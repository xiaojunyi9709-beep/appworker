/**
 * Welcome to Cloudflare Workers! This is your first worker.
 *
 * - Run `npm run dev` in your terminal to start a development server
 * - Open a browser tab at http://localhost:8787/ to see your worker in action
 * - Run `npm run deploy` to publish your worker
 *
 * Learn more at https://developers.cloudflare.com/workers/
 */

// Cloudflare Worker for AI Chat API

// CORS 配置
const corsHeaders = {
	'Access-Control-Allow-Origin': '*',
	'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
	'Access-Control-Allow-Headers': 'Content-Type, Authorization',
	'Access-Control-Max-Age': '86400',
  };
  
  // 处理 CORS 预检请求
  function handleCORS() {
	return new Response(null, {
	  status: 200,
	  headers: corsHeaders,
	});
  }
  
  // 调用 DeepSeek API
  async function callDeepSeekAPI(messages, apiKey) {
	const url = 'https://api.deepseek.com/v1/chat/completions';
	
	const requestBody = {
	  model: 'deepseek-chat',
	  messages: messages,
	  max_tokens: 2048,
	  temperature: 0.7,
	  stream: false
	};
  
	try {
	  const response = await fetch(url, {
		method: 'POST',
		headers: {
		  'Content-Type': 'application/json',
		  'Authorization': `Bearer ${apiKey}`,
		},
		body: JSON.stringify(requestBody),
	  });
  
	  if (!response.ok) {
		const errorText = await response.text();
		console.error('DeepSeek API Error:', response.status, errorText);
		throw new Error(`DeepSeek API Error: ${response.status} - ${errorText}`);
	  }
  
	  const data = await response.json();
	  return data;
	} catch (error) {
	  console.error('Error calling DeepSeek API:', error);
	  throw error;
	}
  }
  
  // 验证请求数据
  function validateChatRequest(data) {
	if (!data || !Array.isArray(data.messages)) {
	  return { valid: false, error: 'Invalid request: messages array is required' };
	}
  
	for (const message of data.messages) {
	  if (!message.role || !message.content) {
		return { valid: false, error: 'Invalid message format: role and content are required' };
	  }
	  if (!['system', 'user', 'assistant'].includes(message.role)) {
		return { valid: false, error: 'Invalid message role: must be system, user, or assistant' };
	  }
	}
  
	return { valid: true };
  }
  
  // 处理聊天请求
  async function handleChatRequest(request, env) {
	try {
	  // 检查 API Key
	  const apiKey = env.DEEPSEEK_API_KEY;
	  if (!apiKey) {
		return new Response(
		  JSON.stringify({ error: 'DeepSeek API key not configured' }),
		  { 
			status: 500, 
			headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
		  }
		);
	  }
  
	  // 解析请求体
	  const data = await request.json();
	  
	  // 验证请求数据
	  const validation = validateChatRequest(data);
	  if (!validation.valid) {
		return new Response(
		  JSON.stringify({ error: validation.error }),
		  { 
			status: 400, 
			headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
		  }
		);
	  }
  
	  // 调用 DeepSeek API
	  const response = await callDeepSeekAPI(data.messages, apiKey);
	  
	  // 返回响应
	  return new Response(
		JSON.stringify({
		  success: true,
		  message: response.choices[0].message,
		  usage: response.usage,
		  timestamp: new Date().toISOString()
		}),
		{
		  status: 200,
		  headers: { ...corsHeaders, 'Content-Type': 'application/json' }
		}
	  );
  
	} catch (error) {
	  console.error('Error in handleChatRequest:', error);
	  
	  return new Response(
		JSON.stringify({ 
		  error: 'Internal server error',
		  details: error.message 
		}),
		{ 
		  status: 500, 
		  headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
		}
	  );
	}
  }
  
  // 处理健康检查
  function handleHealthCheck() {
	return new Response(
	  JSON.stringify({ 
		status: 'healthy', 
		timestamp: new Date().toISOString(),
		service: 'AI Chat API'
	  }),
	  {
		status: 200,
		headers: { ...corsHeaders, 'Content-Type': 'application/json' }
	  }
	);
  }
  
  // 主要的 fetch 事件处理器
  export default {
	async fetch(request, env, ctx) {
	  const url = new URL(request.url);
	  const method = request.method;
  
	  // 处理 CORS 预检请求
	  if (method === 'OPTIONS') {
		return handleCORS();
	  }
  
	  // 路由处理
	  if (url.pathname === '/health' && method === 'GET') {
		return handleHealthCheck();
	  }
  
	  if (url.pathname === '/chat' && method === 'POST') {
		return handleChatRequest(request, env);
	  }
  
	  // 404 处理
	  return new Response(
		JSON.stringify({ 
		  error: 'Not Found',
		  message: 'Available endpoints: GET /health, POST /chat'
		}),
		{ 
		  status: 404, 
		  headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
		}
	  );
	},
  };
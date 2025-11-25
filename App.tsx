import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Box, 
  Layers, 
  Play, 
  CheckCircle2, 
  AlertCircle, 
  Lock, 
  Server, 
  ChevronRight, 
  ChevronDown,
  Activity,
  Code,
  Globe,
  Loader2,
  FileJson,
  Upload,
  RefreshCw,
  Eye,
  Settings,
  ShieldCheck,
  Zap
} from 'lucide-react';
import { DEFAULT_SPEC } from './constants';
import { OpenAPISpec, Operation, Schema, ApiRequestState, ApiResponse } from './types';

// --- 工具函数 ---

const MethodBadge = ({ method }: { method: string }) => {
  const colors: Record<string, string> = {
    get: 'bg-blue-100 text-blue-700 border-blue-200',
    post: 'bg-green-100 text-green-700 border-green-200',
    put: 'bg-orange-100 text-orange-700 border-orange-200',
    delete: 'bg-red-100 text-red-700 border-red-200',
    patch: 'bg-purple-100 text-purple-700 border-purple-200',
  };

  return (
    <span className={`uppercase inline-flex items-center justify-center whitespace-nowrap w-16 h-5 rounded text-[10px] font-bold font-mono border ${colors[method.toLowerCase()] || 'bg-gray-100 text-gray-700'}`}>
      {method}
    </span>
  );
};

const resolveRef = (ref: string, spec: OpenAPISpec): Schema | undefined => {
  if (!ref.startsWith('#/')) return undefined;
  const parts = ref.replace('#/', '').split('/');
  let current: any = spec;
  for (const part of parts) {
    current = current?.[part];
  }
  return current as Schema;
};

const generateExampleJson = (schema: Schema, spec: OpenAPISpec): any => {
  if (schema.$ref) {
    const resolved = resolveRef(schema.$ref, spec);
    return resolved ? generateExampleJson(resolved, spec) : {};
  }
  
  if (schema.example) return schema.example;

  if (schema.type === 'object' && schema.properties) {
    const obj: any = {};
    for (const [key, prop] of Object.entries(schema.properties)) {
      obj[key] = generateExampleJson(prop, spec);
    }
    return obj;
  }

  if (schema.type === 'array' && schema.items) {
    return [generateExampleJson(schema.items, spec)];
  }

  if (schema.type === 'string') return schema.default || "string_value";
  if (schema.type === 'integer' || schema.type === 'number') return schema.default || 0;
  if (schema.type === 'boolean') return schema.default || true;

  return null;
};

// --- 组件 ---

const JsonViewer = ({ data, title }: { data: any, title?: string }) => (
  <div className="bg-slate-900 rounded-lg overflow-hidden border border-slate-700 text-sm shadow-inner mt-2">
    {title && (
      <div className="bg-slate-800 px-3 py-2 text-slate-300 font-medium text-xs border-b border-slate-700 flex justify-between items-center">
        <span>{title}</span>
        <span className="text-[10px] text-slate-500 font-mono">JSON</span>
      </div>
    )}
  <div className="p-3 overflow-x-hidden custom-scrollbar">
      <pre className="text-slate-300 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">
        {typeof data === 'string' ? data : JSON.stringify(data, null, 2)}
      </pre>
    </div>
  </div>
);

const RequestBuilder = ({ 
  method, 
  path, 
  operation, 
  spec, 
  token,
  onRun 
}: { 
  method: string, 
  path: string, 
  operation: Operation, 
  spec: OpenAPISpec, 
  token: string | null,
  onRun: (reqState: ApiRequestState) => void 
}) => {
  const [params, setParams] = useState<Record<string, string>>({});
  const [body, setBody] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [response, setResponse] = useState<ApiResponse | null>(null);
  const [useWebSocket, setUseWebSocket] = useState(false);
  const [wsStatus, setWsStatus] = useState<'idle'|'connecting'|'open'|'closed'|'error'>('idle');
  const [wsLogs, setWsLogs] = useState<string[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const [wsAutoScroll, setWsAutoScroll] = useState(true);
  const [wsLogLimit, setWsLogLimit] = useState(200);
  const logsRef = useRef<HTMLDivElement | null>(null);
  const [wsProtocols, setWsProtocols] = useState<string>('');

  // 初始化 Body 示例
  useEffect(() => {
    if (operation.requestBody) {
      const content = operation.requestBody.content?.['application/json'];
      if (content?.schema) {
        const example = generateExampleJson(content.schema, spec);
        setBody(JSON.stringify(example, null, 2));
      }
    } else {
      setBody('');
    }
    setResponse(null);
    setParams({});
  }, [path, method, operation, spec]);

  useEffect(() => {
    if (wsAutoScroll && logsRef.current) {
      logsRef.current.scrollTop = logsRef.current.scrollHeight;
    }
  }, [wsLogs, wsAutoScroll]);

  const handleSend = async () => {
    if (useWebSocket) {
      if (wsRef.current && wsStatus === 'open') {
        try {
          wsRef.current.send(body || '');
          setWsLogs(prev => [...prev, `>> ${body || ''}`]);
        } catch (e: any) {
          setWsLogs(prev => [...prev, `! send error: ${e.message}`]);
        }
        return;
      }
      try {
        setWsStatus('connecting');
        setWsLogs(prev => [...prev, 'connecting...']);
        const base = spec.servers?.[0]?.url || window.location.origin;
        const basePath = (()=>{ try { const u = new URL(base); return (u.pathname||'').replace(/\/+$/,''); } catch { return ''; } })();
        let p = path.startsWith('/') ? path : `/${path}`;
        if (basePath && p.startsWith(basePath)) p = p.slice(basePath.length) || '/';
        const rel = p.replace(/^\/+/, '');
        const u = new URL(rel, base.endsWith('/') ? base : base + '/');
        u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
        if (token) {
          const qs = new URLSearchParams(u.search);
          qs.set('token', token);
          u.search = qs.toString();
        }
        setWsLogs(prev => [...prev, `url: ${u.toString()}`]);
        const protos = wsProtocols.split(',').map(s=>s.trim()).filter(Boolean);
        const ws = protos.length ? new WebSocket(u.toString(), protos) : new WebSocket(u.toString());
        wsRef.current = ws;
        ws.onopen = () => { setWsStatus('open'); setWsLogs(prev => [...prev, 'connected']); };
        ws.onmessage = (ev) => { setWsLogs(prev => [...prev, `<< ${typeof ev.data === 'string' ? ev.data : '[binary]'}`]); };
        ws.onerror = () => { setWsStatus('error'); setWsLogs(prev => [...prev, 'error']); };
        ws.onclose = () => { setWsStatus('closed'); setWsLogs(prev => [...prev, 'closed']); wsRef.current = null; };
      } catch (e: any) {
        setWsStatus('error');
        setWsLogs(prev => [...prev, `! connect error: ${e.message}`]);
      }
      return;
    }
    setIsLoading(true);
    setResponse(null);
    const startTime = Date.now();

    // 分离路径参数和查询参数
    const pathParams: Record<string, string> = {};
    const queryParams: Record<string, string> = {};
    
    operation.parameters?.forEach(p => {
      if (p.in === 'path' && params[p.name]) pathParams[p.name] = params[p.name];
      if (p.in === 'query' && params[p.name]) queryParams[p.name] = params[p.name];
    });

    const currentState: ApiRequestState = {
      path,
      method,
      pathParams,
      queryParams,
      body,
      isLoading: true,
      response: null
    };
    
    onRun(currentState);

    const base = spec.servers?.[0]?.url || '';
    let targetPath = path;
    Object.entries(pathParams).forEach(([key, val]) => {
      targetPath = targetPath.replace(`{${key}}`, val);
    });
    let url: string;
    try {
      const basePath = (()=>{ try { const u = new URL(base); return (u.pathname||'').replace(/\/+$/,''); } catch { return ''; } })();
      let p = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;
      if (basePath && p.startsWith(basePath)) p = p.slice(basePath.length) || '/';
      const rel = p.replace(/^\/+/, '');
      const urlObj = new URL(rel, base.endsWith('/') ? base : base + '/');
      const qs = new URLSearchParams(queryParams).toString();
      if (qs) urlObj.search = qs;
      url = urlObj.toString();
    } catch {
      const rel = targetPath.replace(/^\/+/, '');
      const urlObj = new URL(rel, window.location.origin + '/');
      const qs = new URLSearchParams(queryParams).toString();
      if (qs) urlObj.search = qs;
      url = urlObj.toString();
    }

    try {
      const headers: HeadersInit = {
        'Content-Type': 'application/json',
      };

      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch(url, {
        method: method.toUpperCase(),
        headers,
        body: ['get', 'head'].includes(method.toLowerCase()) ? undefined : body,
      });

      let data;
      const text = await res.text();
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
      
      const time = Date.now() - startTime;

      const apiRes: ApiResponse = {
        status: res.status,
        statusText: res.statusText,
        data,
        headers: {},
        time
      };
      
      res.headers.forEach((val, key) => { apiRes.headers[key] = val; });
      setResponse(apiRes);

    } catch (err: any) {
      const time = Date.now() - startTime;
      setResponse({
        status: 0,
        statusText: 'Network Error',
        data: { message: err.message },
        headers: {},
        time
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white">
      {/* 参数部分 */}
      <div className="p-6 border-b border-slate-100 flex-shrink-0">
        <div className="flex items-center gap-3 mb-6">
          <MethodBadge method={method} />
          <h2 className="text-xl font-semibold text-slate-800 font-mono tracking-tight select-all">{(() => {
            try {
              const u = new URL(spec.servers?.[0]?.url || 'http://localhost');
              const basePath = (u.pathname || '').replace(/\/+$/, '');
              const p = path.startsWith('/') ? path : `/${path}`;
              if (basePath && p.startsWith(basePath)) return p.slice(basePath.length) || '/';
              return p;
            } catch {
              return path;
            }
          })()}</h2>
        </div>

        <div className="space-y-6">
          {operation.parameters && operation.parameters.length > 0 && (
            <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-2">
                 <Settings size={14} /> 请求参数 (Parameters)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {operation.parameters.map((param) => (
                  <div key={param.name} className="relative group">
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5 flex justify-between">
                      <span>{param.name} {param.required && <span className="text-red-500">*</span>}</span>
                      <span className="px-1.5 py-0.5 bg-slate-200 rounded text-slate-500 text-[9px] uppercase font-mono">{param.in}</span>
                    </label>
                    <input
                      type="text"
                      className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-sm group-hover:border-slate-400"
                      placeholder={`输入 ${param.name}`}
                      value={params[param.name] || ''}
                      onChange={(e) => setParams(p => ({ ...p, [param.name]: e.target.value }))}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {operation.requestBody && (
            <div className="flex flex-col">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-2">
                <Code size={14} /> 请求体 (JSON Body)
              </h3>
              <div className="relative group">
                <textarea
                  className="w-full h-48 bg-slate-900 text-slate-100 font-mono text-xs p-4 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 resize-y shadow-inner border border-slate-800 group-hover:border-slate-600 transition-colors"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  spellCheck={false}
                />
                <div className="absolute top-2 right-2 px-2 py-1 bg-slate-800 rounded text-[10px] text-slate-400 font-mono pointer-events-none">
                  application/json
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end pt-2">
            <label className="mr-3 flex items-center gap-2 text-xs text-slate-600">
              <input type="checkbox" className="accent-primary" checked={useWebSocket} onChange={(e)=>setUseWebSocket(e.target.checked)} />
              使用 WebSocket
            </label>
            {useWebSocket && (
              <input
                type="text"
                value={wsProtocols}
                onChange={(e)=>setWsProtocols(e.target.value)}
                placeholder="子协议(逗号分隔)"
                className="w-44 bg-white border border-slate-300 rounded-md px-3 py-2 text-xs mr-3"
              />
            )}
            <button
              onClick={handleSend}
              disabled={isLoading}
              className={`flex items-center justify-center gap-2 w-full md:w-auto px-8 py-2.5 rounded-lg text-sm font-bold transition-all ${
                isLoading 
                  ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                  : 'bg-gradient-to-r from-primary to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 active:transform active:scale-95'
              }`}
            >
              {useWebSocket ? (wsStatus==='open' ? <Upload size={18} /> : <Play size={18} fill="currentColor" />) : (isLoading ? <Loader2 className="animate-spin" size={18} /> : <Play size={18} fill="currentColor" />)}
              {useWebSocket ? (wsStatus==='open' ? '发送消息' : '连接 WebSocket') : (isLoading ? '请求执行中...' : '发送请求')}
            </button>
          </div>
    </div>
  </div>

  {/* 响应部分 */}
  <div className="flex-1 p-6 bg-slate-50/50 overflow-y-auto">
    {useWebSocket ? (
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-xs">
          <span className={`px-2 py-1 rounded border ${wsStatus==='open'?'bg-green-50 border-green-200 text-green-700':wsStatus==='connecting'?'bg-amber-50 border-amber-200 text-amber-700':wsStatus==='error'?'bg-red-50 border-red-200 text-red-700':'bg-slate-50 border-slate-200 text-slate-600'}`}>{wsStatus}</span>
          {wsRef.current && wsStatus==='open' && (
            <button onClick={()=>{wsRef.current?.close();}} className="text-xs px-2 py-1 rounded bg-slate-200 text-slate-700">断开</button>
          )}
          <label className="ml-auto flex items-center gap-2">
            <input type="checkbox" className="accent-primary" checked={wsAutoScroll} onChange={(e)=>setWsAutoScroll(e.target.checked)} />
            自动滚动
          </label>
          <div className="flex items-center gap-2">
            <span>只看最近</span>
            <input type="number" min={50} max={5000} value={wsLogLimit} onChange={(e)=>setWsLogLimit(Math.max(50, Math.min(5000, parseInt(e.target.value||'200'))))} className="w-20 bg-white border border-slate-300 rounded px-2 py-1" />
            <span>条</span>
            <button onClick={()=>navigator.clipboard.writeText(wsLogs.join('\n'))} className="text-xs px-2 py-1 rounded bg-slate-200 text-slate-700">复制</button>
            <button onClick={()=>setWsLogs([])} className="text-xs px-2 py-1 rounded bg-slate-200 text-slate-700">清空</button>
          </div>
        </div>
        <div className="bg-slate-900 rounded-lg overflow-hidden border border-slate-700 text-sm shadow-inner">
          <div ref={logsRef} className="p-3 overflow-y-auto h-64 custom-scrollbar">
            <pre className="text-slate-300 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">{wsLogs.slice(-wsLogLimit).join('\n')}</pre>
          </div>
        </div>
      </div>
    ) : response ? (
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-300 pb-10">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                <Activity size={16} /> 响应结果
              </h3>
              <div className="flex items-center gap-3 text-sm">
                <span className={`px-2.5 py-1 rounded-full font-mono font-bold text-xs ${
                  response.status >= 200 && response.status < 300 
                  ? 'bg-green-100 text-green-700 border border-green-200' 
                  : 'bg-red-100 text-red-700 border border-red-200'
                }`}>
                  {response.status} {response.statusText}
                </span>
                <span className="text-slate-400 font-mono text-xs">
                  {response.time}ms
                </span>
              </div>
            </div>
            
            <div className="space-y-4">
               {/* 统一响应结构 BaseResponse 的可视化解析 */}
               {response.data && typeof response.data === 'object' && 'code' in response.data && (
                 <div className={`p-4 rounded-lg border ${
                   response.data.code === 0 
                     ? 'bg-green-50 border-green-200 text-green-800' 
                     : 'bg-red-50 border-red-200 text-red-800'
                 } text-sm font-medium flex flex-col sm:flex-row gap-4 shadow-sm`}>
                    <div className="flex items-center gap-2">
                      {response.data.code === 0 ? <CheckCircle2 size={18}/> : <AlertCircle size={18}/>}
                      <span><strong>状态码:</strong> {response.data.code}</span>
                    </div>
                    {response.data.msg && (
                      <div className="flex items-center gap-2 border-l border-current/20 pl-4">
                         <span><strong>消息:</strong> {response.data.msg}</span>
                      </div>
                    )}
                    {response.data.err && (
                      <div className="flex items-center gap-2 border-l border-current/20 pl-4 text-red-600 font-bold">
                         <span><strong>错误:</strong> {response.data.err}</span>
                      </div>
                    )}
                 </div>
               )}
              <JsonViewer data={response.data} title="响应体 (Response Body)" />
            </div>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-slate-400/60 pb-20">
            <div className="w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center mb-6 shadow-sm border border-slate-200">
              <Server size={42} className="text-slate-300" />
            </div>
            <p className="font-medium text-slate-500 text-lg">准备就绪</p>
            <p className="text-sm mt-2 max-w-xs text-center">在上方配置参数并点击“发送请求”来测试接口。</p>
          </div>
        )}
      </div>
    </div>
  );
};

// --- 主应用 ---

export default function App() {
  const [spec, setSpec] = useState<OpenAPISpec>(DEFAULT_SPEC);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<'idle' | 'loading' | 'success' | 'failed'>('idle');
  const [autoLoginLogs, setAutoLoginLogs] = useState<string[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [editingServerUrl, setEditingServerUrl] = useState(false);
  const [serverUrlInput, setServerUrlInput] = useState('');

  useEffect(() => {
    const stored = localStorage.getItem('openapi_spec');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (parsed && parsed.openapi && parsed.paths) {
          setSpec(parsed);
          return;
        }
      } catch {}
    }
    (async () => {
      try {
        const res = await fetch('/openapi.json');
        if (res.ok) {
          const json = await res.json();
          if (json && json.openapi && json.paths) {
            setSpec(json);
          }
        }
      } catch {}
    })();
  }, []);

  // 自动登录逻辑
  const performAutoLogin = useCallback(async (currentSpec: OpenAPISpec) => {
    setAuthStatus('loading');
    setAutoLoginLogs(prev => [...prev, '正在尝试自动登录到 /auth/login...', '使用默认凭证: admin / admin123']);
    
    try {
      const baseUrl = currentSpec.servers?.[0]?.url;
      if (!baseUrl) throw new Error('未配置服务器地址');
      const loginUrl = baseUrl.endsWith('/') ? `${baseUrl}auth/login` : `${baseUrl}/auth/login`;
      
      const res = await fetch(loginUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'admin', password: 'admin123' })
      });

      let json;
      try {
        json = await res.json();
      } catch (e) {
        throw new Error("Login response is not JSON");
      }
      
      // 规范: { code, data, err, msg }
      if (json.code === 0) {
        let extractedToken = '';
        
        // 尝试从 data 中提取 token
        if (typeof json.data === 'string') {
           // data 直接是 token
           extractedToken = json.data;
        } else if (typeof json.data === 'object' && json.data !== null) {
           // data 是对象，查找 token 字段
           if (json.data.token) extractedToken = json.data.token;
           else if (json.data.access_token) extractedToken = json.data.access_token;
           else if (json.data.accessToken) extractedToken = json.data.accessToken;
        }

        if (extractedToken) {
          setToken(extractedToken);
          setAuthStatus('success');
          setAutoLoginLogs(prev => [...prev, `登录成功! Code: ${json.code}`, `Token 已获取: ${extractedToken.substring(0, 15)}...`]);
        } else {
           throw new Error('登录成功但未返回 token');
        }

      } else {
        throw new Error(json.msg || json.err || `错误码: ${json.code}`);
      }
    } catch (error: any) {
      setAuthStatus('failed');
      setAutoLoginLogs(prev => [...prev, `登录失败: ${error.message}`]);
    }
  }, []);

  useEffect(() => {
    performAutoLogin(spec);
  }, [spec, performAutoLogin]);

  const handleImportSpec = () => {
    try {
      const parsed = JSON.parse(importText);
      
      setSpec(prev => {
        // 深拷贝基础结构
        const merged: OpenAPISpec = { ...prev };
        
        // 1. 覆盖基础信息 (如果导入了新信息)
        if (parsed.openapi) merged.openapi = parsed.openapi;
        if (parsed.info) merged.info = parsed.info;
        if (parsed.servers && parsed.servers.length > 0) merged.servers = parsed.servers;

        // 2. 合并 Components (Schemas, SecuritySchemes 等)
        // 确保 components 对象存在
        merged.components = merged.components || {};
        const parsedComponents = parsed.components || {};
        
        // 合并 schemas
        merged.components.schemas = {
          ...(merged.components.schemas || {}),
          ...(parsedComponents.schemas || {})
        };
        
        // 合并 securitySchemes
        merged.components.securitySchemes = {
          ...(merged.components.securitySchemes || {}),
          ...(parsedComponents.securitySchemes || {})
        };

        // 3. 合并 Paths (核心逻辑：相同 API 覆盖)
        merged.paths = { ...(merged.paths || {}) };
        if (parsed.paths) {
          Object.entries(parsed.paths).forEach(([path, pathItem]: [string, any]) => {
            if (merged.paths[path]) {
              // 路径已存在，合并/覆盖 method
              merged.paths[path] = {
                ...merged.paths[path],
                ...pathItem
              };
            } else {
              // 新路径直接添加
              merged.paths[path] = pathItem;
            }
          });
        }

        try { localStorage.setItem('openapi_spec', JSON.stringify(merged)); } catch {}
        return merged;
      });

      setShowImport(false);
      // 保持重置状态以触发重新认证检查，确保新导入的 API 能用上最新的配置
      setAutoLoginLogs([]);
      setToken(null); 
      setImportText('');
    } catch (e) {
      alert("JSON 格式错误，请检查后再试。");
    }
  };

  // 根据 Tags 分组路径
  const tags: Record<string, { path: string, method: string, op: Operation }[]> = {};
  
  if (spec.paths) {
    const serverBasePath = (() => {
      try {
        const u = new URL(spec.servers?.[0]?.url || 'http://localhost');
        return (u.pathname || '').replace(/\/+$/, '');
      } catch {
        return '';
      }
    })();
    Object.entries(spec.paths).forEach(([path, pathItem]) => {
      const raw = path.startsWith('/') ? path : `/${path}`;
      let trimmed = raw;
      if (serverBasePath && trimmed.startsWith(serverBasePath)) {
        trimmed = trimmed.slice(serverBasePath.length) || '/';
      }
      const seg = trimmed.replace(/^\/+/, '').split('/')[0] || '默认 (Default)';
      ['get', 'post', 'put', 'delete', 'patch'].forEach(method => {
        if (pathItem[method]) {
          const op = pathItem[method] as Operation;
          if (!tags[seg]) tags[seg] = [];
          tags[seg].push({ path: raw, method, op });
        }
      });
    });
  }

  // 默认选中第一个接口
  useEffect(() => {
    if (!selectedPath && Object.keys(tags).length > 0) {
      const firstTag = Object.keys(tags)[0];
      if (tags[firstTag].length > 0) {
        const firstEndpoint = tags[firstTag][0];
        setSelectedPath(firstEndpoint.path);
        setSelectedMethod(firstEndpoint.method);
      }
    }
  }, [tags, selectedPath]);

  const currentOperation = selectedPath && selectedMethod 
    ? spec.paths[selectedPath][selectedMethod] 
    : null;

  return (
    <div className="flex h-screen bg-slate-100 overflow-hidden font-sans text-slate-800">
      {/* 侧边栏 */}
      <div className={`flex-shrink-0 bg-white border-r border-slate-200 transition-all duration-300 flex flex-col z-10 ${sidebarOpen ? 'w-80' : 'w-0 opacity-0 overflow-hidden'}`}>
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-lg flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
              <Zap size={20} fill="currentColor" className="text-white" />
            </div>
            <div>
              <h1 className="font-bold text-slate-800 text-lg tracking-tight">API 自动化测试</h1>
              <p className="text-[10px] text-slate-500 font-medium bg-slate-100 inline-block px-1.5 rounded">Auto-Test v1.0</p>
            </div>
          </div>
          <button onClick={() => setShowImport(true)} className="text-slate-400 hover:text-blue-600 transition-colors p-2 hover:bg-slate-100 rounded-md" title="导入 OpenAPI JSON">
            <FileJson size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-4 custom-scrollbar">
          {Object.entries(tags).map(([tag, endpoints]) => (
            <div key={tag} className="mb-6">
              <h3 className="px-6 text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                {tag}
              </h3>
              <div>
                {endpoints.map((ep) => (
                  <button
                    key={`${ep.path}-${ep.method}`}
                    onClick={() => {
                      setSelectedPath(ep.path);
                      setSelectedMethod(ep.method);
                    }}
                    className={`w-full text-left px-6 py-3 flex items-start gap-3 border-l-4 transition-all hover:bg-slate-50 ${
                      selectedPath === ep.path && selectedMethod === ep.method
                        ? 'bg-blue-50/60 border-primary'
                        : 'border-transparent'
                    }`}
                  >
                    <div className="mt-0.5"><MethodBadge method={ep.method} /></div>
                    <div className="overflow-hidden min-w-0 flex-1">
                      <div className={`text-xs font-medium truncate mb-0.5 ${selectedPath === ep.path && selectedMethod === ep.method ? 'text-blue-900' : 'text-slate-700'}`}>
                        {(() => {
                          try {
                            const u = new URL(spec.servers?.[0]?.url || 'http://localhost');
                            const basePath = (u.pathname || '').replace(/\/+$/, '');
                            const p = ep.path.startsWith('/') ? ep.path : `/${ep.path}`;
                            if (basePath && p.startsWith(basePath)) return p.slice(basePath.length) || '/';
                            return p;
                          } catch {
                            return ep.path;
                          }
                        })()}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {ep.op.summary || ep.op.operationId || '无描述'}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* 底部：认证状态 */}
        <div className="p-4 bg-slate-50 border-t border-slate-200">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className={`relative flex h-2.5 w-2.5`}>
                 <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${authStatus === 'success' ? 'bg-green-400' : authStatus === 'loading' ? 'bg-amber-400' : 'bg-red-400'}`}></span>
                 <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${authStatus === 'success' ? 'bg-green-500' : authStatus === 'loading' ? 'bg-amber-500' : 'bg-red-500'}`}></span>
              </div>
              <span className="text-xs font-bold text-slate-700">
                {authStatus === 'success' ? '已连接 (Authenticated)' : authStatus === 'loading' ? '登录中...' : '未连接'}
              </span>
            </div>
            <button onClick={() => performAutoLogin(spec)} className="text-slate-400 hover:text-primary transition-transform hover:rotate-180 duration-500" title="重试登录">
              <RefreshCw size={14} className={authStatus === 'loading' ? 'animate-spin' : ''}/>
            </button>
          </div>
          <div className="text-[10px] text-slate-500 font-mono bg-white p-2.5 rounded border border-slate-200 shadow-sm max-h-32 overflow-y-auto custom-scrollbar">
             {autoLoginLogs.length === 0 && <span className="opacity-50 italic">等待初始化...</span>}
             {autoLoginLogs.map((log, i) => <div key={i} className="mb-1.5 last:mb-0 border-b border-dashed border-slate-100 last:border-0 pb-1 last:pb-0 leading-relaxed">{log}</div>)}
          </div>
        </div>
      </div>

      {/* 主内容区 */}
      <div className="flex-1 flex flex-col min-w-0 bg-white">
        {/* 顶部导航 */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 flex-shrink-0 shadow-sm z-20">
          <div className="flex items-center gap-4">
             <button 
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 hover:bg-slate-100 rounded-lg text-slate-500 transition-colors"
             >
               {sidebarOpen ? <ChevronDown className="rotate-90" size={20} /> : <ChevronRight size={20} />}
             </button>
             <div className="flex items-center gap-2 text-slate-500 text-sm bg-slate-100 py-1.5 px-3 rounded-full border border-slate-200">
                <Globe size={14} className="text-slate-400"/>
                {editingServerUrl ? (
                  <input
                    className="font-mono text-xs bg-transparent outline-none"
                    value={serverUrlInput}
                    onChange={(e)=>setServerUrlInput(e.target.value)}
                    onBlur={() => {
                      const url = serverUrlInput.trim();
                      setSpec(prev => {
                        const merged: OpenAPISpec = { ...prev };
                        const current = merged.servers && merged.servers.length>0 ? merged.servers[0] : { url } as any;
                        merged.servers = merged.servers && merged.servers.length>0 ? [...merged.servers] : [current];
                        merged.servers[0] = { ...(merged.servers[0]||{}), url };
                        try { localStorage.setItem('openapi_spec', JSON.stringify(merged)); } catch {}
                        return merged;
                      });
                      setEditingServerUrl(false);
                    }}
                    onKeyDown={(e)=>{ if (e.key==='Enter') { (e.target as HTMLInputElement).blur(); } }}
                    autoFocus
                  />
                ) : (
                  <button
                    className="font-mono font-medium text-xs truncate max-w-[300px] text-left"
                    title={spec.servers?.[0]?.url}
                    onClick={()=>{ setEditingServerUrl(true); setServerUrlInput(spec.servers?.[0]?.url || 'http://localhost:3000/api/v1'); }}
                  >
                    {spec.servers?.[0]?.url || 'No Server'}
                  </button>
                )}
             </div>
          </div>
          <div className="flex items-center gap-4">
             {token && (
               <div className="flex items-center gap-2 px-3 py-1.5 bg-green-50 text-green-700 rounded-full text-xs font-bold border border-green-200 shadow-sm animate-in fade-in zoom-in duration-300">
                 <ShieldCheck size={14} />
                 <span>Token 已附带</span>
               </div>
             )}
          </div>
        </header>

        {/* 内容滚动区 */}
        <div className="flex-1 overflow-hidden relative">
          {currentOperation && selectedMethod && selectedPath ? (
            <RequestBuilder
              path={selectedPath}
              method={selectedMethod}
              operation={currentOperation}
              spec={spec}
              token={token}
              onRun={(reqState) => {
                 // 可以在这里扩展日志记录
              }}
            />
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-slate-400 bg-slate-50/30">
              <div className="bg-white p-10 rounded-2xl shadow-xl shadow-slate-200/50 text-center border border-slate-100 max-w-md">
                <Box size={56} className="mb-6 text-primary mx-auto opacity-90" />
                <h3 className="text-xl font-bold text-slate-800 mb-3">请选择一个接口</h3>
                <p className="text-sm text-slate-500 leading-relaxed">
                  点击左侧侧边栏中的 API 接口，查看详细参数定义并执行测试请求。
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 导入模态框 */}
      {showImport && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl flex flex-col max-h-[85vh] border border-slate-200">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 rounded-t-xl">
              <h3 className="font-bold text-slate-800 flex items-center gap-2 text-lg">
                <Upload size={20} className="text-primary"/> 导入 OpenAPI JSON
              </h3>
              <button onClick={() => setShowImport(false)} className="text-slate-400 hover:text-slate-600 p-1 hover:bg-slate-200 rounded-full transition-colors">
                ✕
              </button>
            </div>
            <div className="p-5 flex-1 overflow-hidden flex flex-col bg-white">
              <p className="text-xs text-slate-500 mb-3">请粘贴符合 OpenAPI 3.0+ 标准的 JSON 内容（支持增量合并）：</p>
              <textarea 
                className="flex-1 w-full border border-slate-200 rounded-lg p-4 font-mono text-xs bg-slate-50 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all resize-none shadow-inner"
                placeholder='{"openapi": "3.0.0", "info": { ... }, "paths": { ... }}'
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
              />
            </div>
            <div className="p-5 border-t border-slate-100 flex justify-end gap-3 bg-slate-50/50 rounded-b-xl">
              <button 
                onClick={() => setShowImport(false)}
                className="px-5 py-2.5 text-slate-600 font-medium hover:bg-slate-200 rounded-lg text-sm transition-colors"
              >
                取消
              </button>
              <button 
                onClick={handleImportSpec}
                className="px-6 py-2.5 bg-primary text-white font-bold rounded-lg text-sm hover:bg-blue-600 shadow-lg shadow-blue-500/30 transition-all active:scale-95"
              >
                导入并合并
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

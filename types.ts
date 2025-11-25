export interface OpenAPISpec {
  openapi: string;
  info: {
    title: string;
    version: string;
    description?: string;
  };
  servers: {
    url: string;
    description?: string;
  }[];
  paths: {
    [key: string]: PathItem;
  };
  components?: {
    schemas?: { [key: string]: Schema };
    securitySchemes?: { [key: string]: any };
  };
}

export interface PathItem {
  get?: Operation;
  post?: Operation;
  put?: Operation;
  delete?: Operation;
  patch?: Operation;
  [key: string]: any;
}

export interface Operation {
  tags?: string[];
  summary?: string;
  description?: string;
  operationId?: string;
  parameters?: Parameter[];
  requestBody?: RequestBody;
  responses?: { [key: string]: Response };
  security?: { [key: string]: string[] }[];
}

export interface Parameter {
  name: string;
  in: 'query' | 'header' | 'path' | 'cookie';
  description?: string;
  required?: boolean;
  schema?: Schema;
}

export interface RequestBody {
  description?: string;
  required?: boolean;
  content: {
    [contentType: string]: {
      schema: Schema;
    };
  };
}

export interface Response {
  description: string;
  content?: {
    [contentType: string]: {
      schema: Schema;
    };
  };
}

export interface Schema {
  type?: string;
  properties?: { [key: string]: Schema };
  items?: Schema;
  required?: string[];
  $ref?: string;
  example?: any;
  format?: string;
  description?: string;
  enum?: any[];
  nullable?: boolean;
  additionalProperties?: boolean | Schema;
  default?: any;
  allOf?: Schema[];
  oneOf?: Schema[];
  anyOf?: Schema[];
  not?: Schema;
}

export interface ApiRequestState {
  path: string;
  method: string;
  pathParams: Record<string, string>;
  queryParams: Record<string, string>;
  body: string;
  isLoading: boolean;
  response: ApiResponse | null;
}

export interface ApiResponse {
  status: number;
  statusText: string;
  data: any;
  headers: Record<string, string>;
  time: number;
}
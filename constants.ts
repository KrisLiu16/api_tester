import { OpenAPISpec } from "./types";

export const DEFAULT_SPEC: OpenAPISpec = {
  "openapi": "3.0.3",
  "info": {
    "title": "AIDOC Backend API",
    "version": "1.0.0",
    "description": "所有接口统一响应结构 { code, data, err, msg }，成功 code=200。鉴权采用 Bearer JWT。"
  },
  "servers": [
    {
      "url": "http://localhost:3000/api/v1"
    }
  ],
  "components": {
    "securitySchemes": {
      "bearerAuth": {
        "type": "http",
        "scheme": "bearer",
        "bearerFormat": "JWT"
      }
    },
    "schemas": {
      "HealthStatus": {
        "type": "object",
        "properties": {
          "status": {
            "type": "string",
            "example": "running"
          },
          "version": {
            "type": "string",
            "example": "1.0.0"
          },
          "database": {
            "type": "string",
            "example": "connected"
          }
        },
        "required": [
          "status",
          "version",
          "database"
        ]
      },
      "SystemStatus": {
        "type": "object",
        "properties": {
          "status": {
            "type": "string",
            "example": "running"
          },
          "version": {
            "type": "string",
            "example": "1.0.0"
          },
          "timestamp": {
            "type": "string",
            "format": "date-time"
          },
          "ws_base_url": {
            "type": "string"
          },
          "goroutines": {
            "type": "integer"
          },
          "alloc_bytes": {
            "type": "integer"
          },
          "heap_alloc_bytes": {
            "type": "integer"
          },
          "heap_inuse_bytes": {
            "type": "integer"
          },
          "stack_inuse_bytes": {
            "type": "integer"
          },
          "gc_count": {
            "type": "integer"
          },
          "gc_pause_total_ns": {
            "type": "integer"
          },
          "gpu_servers_count": {
            "type": "integer"
          },
          "cpu_servers_count": {
            "type": "integer"
          },
          "storage_servers_count": {
            "type": "integer"
          }
        },
        "required": [
          "status",
          "version"
        ]
      },
      "BaseResponse": {
        "type": "object",
        "properties": {
          "code": {
            "type": "integer",
            "example": 200
          },
          "data": {
            "nullable": true
          },
          "err": {
            "type": "string",
            "example": ""
          },
          "msg": {
            "type": "string",
            "example": ""
          }
        },
        "required": [
          "code",
          "data",
          "err",
          "msg"
        ]
      },
      "AuthMeData": {
        "type": "object",
        "properties": {
          "username": {
            "type": "string"
          }
        },
        "required": [
          "username"
        ]
      },
      "AuthUser": {
        "type": "object",
        "properties": {
          "username": {
            "type": "string"
          },
          "password": {
            "type": "string"
          },
          "nickname": {
            "type": "string"
          },
          "roles": {
            "type": "array",
            "items": {
              "type": "string"
            }
          }
        },
        "required": [
          "username",
          "roles"
        ]
      },
      "MenuAllItem": {
        "type": "object",
        "description": "递归菜单项定义",
        "properties": {
          "id": { "type": "string" },
          "name": { "type": "string" },
          "path": { "type": "string" },
          "icon": { "type": "string" },
          "children": {
             "type": "array",
             "items": {
               "$ref": "#/components/schemas/MenuAllItem"
             }
          }
        }
      },
      "SystemMenuItem": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "path": {
            "type": "string"
          },
          "icon": {
            "type": "string"
          },
          "children": {
            "type": "array",
            "items": {
              "$ref": "#/components/schemas/MenuAllItem"
            }
          }
        },
        "additionalProperties": true
      }
    }
  },
  "paths": {
    "/status": {
      "get": {
        "tags": [
          "Health"
        ],
        "summary": "查询健康状态",
        "description": "HTTP GET 返回健康状态 JSON",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HealthStatus"
                }
              }
            }
          }
        }
      }
    },
    "/auth/login": {
      "post": {
        "tags": [
          "Auth"
        ],
        "summary": "登录",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "username": {
                    "type": "string",
                    "example": "admin"
                  },
                  "password": {
                    "type": "string",
                    "example": "admin123"
                  }
                },
                "required": [
                  "username",
                  "password"
                ]
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "登录成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResponse"
                }
              }
            }
          }
        }
      }
    },
    "/system/status": {
      "get": {
        "tags": [
           "System"
        ],
        "summary": "系统详细状态",
        "description": "获取详细的系统运行指标",
        "security": [
          {
            "bearerAuth": []
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "allOf": [
                    { "$ref": "#/components/schemas/BaseResponse" },
                    {
                      "type": "object",
                      "properties": {
                        "data": { "$ref": "#/components/schemas/SystemStatus" }
                      }
                    }
                  ]
                }
              }
            }
          }
        }
      }
    }
  }
};
import { OpenAPISpec } from "./types";

export const DEFAULT_SPEC: OpenAPISpec = {
  openapi: "3.0.3",
  info: {
    title: "API Tester",
    version: "1.0.0"
  },
  servers: [],
  components: {},
  paths: {}
};

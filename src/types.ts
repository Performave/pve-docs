export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

export type Parameter = {
  name: string;
  type?: string;
  required: boolean;
  description?: string;
  enum?: string[];
  default?: unknown;
  minimum?: number;
  maximum?: number;
  format?: string;
};

export type Endpoint = {
  id: string;
  method: HttpMethod;
  path: string;
  section: string;
  summary?: string;
  description?: string;
  pathParameters: Parameter[];
  requestParameters: Parameter[];
  returns?: unknown;
  permissions?: unknown;
  raw: unknown;
  searchText: string;
};

export type SearchIndexItem = {
  id: string;
  title: string;
  method: HttpMethod;
  path: string;
  section: string;
  summary?: string;
  searchText: string;
};

export type CliOptions = {
  input: string;
  out: string;
  verbose: boolean;
  clean: boolean;
};

import type { DataFormat } from "./types";

export const dataFormatExamples = {
  json: `{
  "app": {
    "name": "IT Tools",
    "environment": "development",
    "enabled": "true",
    "port": "3000"
  }
}
`,
  yaml: `app:
  name: IT Tools
  environment: development
  enabled: "true"
  port: "3000"
`,
  xml: `<app>
  <name>IT Tools</name>
  <environment>development</environment>
  <enabled>true</enabled>
  <port>3000</port>
</app>
`,
  toml: `[app]
name = "IT Tools"
environment = "development"
enabled = "true"
port = "3000"
`,
  ini: `; Example application configuration
[app]
name = IT Tools
environment = development
enabled = true
port = 3000
`,
  properties: `# Example application configuration
app.name = IT Tools
app.environment = development
app.enabled = true
app.port = 3000
`,
  csv: `name,team,code
Ada,Tools,001
Lin,Core,002
Ada,Tools,001
`,
  tsv: `name\tteam\tcode
Ada\tTools\t001
Lin\tCore\t002
Ada\tTools\t001
`,
} satisfies Record<DataFormat, string>;

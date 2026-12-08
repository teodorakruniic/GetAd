import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { registerTools } from "./tools.js";
import { registerResources } from "./resources.js";

async function main(): Promise<void> {
    const server = new McpServer({
        name: "getad-mcp-server",
        version: "1.0.0"
    });

    registerTools(server);
    registerResources(server);

    const transport = new StdioServerTransport();

    await server.connect(transport);

    console.error("GetAd MCP server started.");
}

main().catch(() => {
    console.error("Failed to start GetAd MCP server.");
    process.exit(1);
});
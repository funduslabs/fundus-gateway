# User guide

For people who use AI assistants such as Claude, Cursor or VS Code with
their organisation's internal tools through the Fundus Gateway. Your
administrators decide which tools are offered and who may use them; this
guide shows how to find them, connect your assistant, and what to do when a
call is blocked.

## Contents

1. [How it works](#1-how-it-works)
2. [Find your tools: the catalog](#2-find-your-tools-the-catalog)
3. [Connect your MCP client](#3-connect-your-mcp-client)
4. [My connections](#4-my-connections)
5. [When a call is blocked](#5-when-a-call-is-blocked)
6. [What is recorded about you](#6-what-is-recorded-about-you)

## 1. How it works

- Your organisation runs the gateway at its own address, e.g.
  `https://fundus.example.com`. You sign in there with your organisation
  account, as for every Fundus product.
- Administrators bundle approved tools in **virtual servers**. Each has
  one MCP URL, such as `https://fundus.example.com/api/gateway/v1/mcp/jira-tools`.
  You add that URL to your AI assistant once.
- When the assistant connects, it opens your browser, you sign in and
  allow the access. You never copy a password or token into the assistant,
  and you can remove the access at any time.
- Every call goes through the gateway, which checks that you may use the
  tool and records the call under a pseudonym.

To use the gateway at all you need the permission `gateway.use`; ask
your administrator if **Gateway** is missing from the navigation.

## 2. Find your tools: the catalog

Open **Gateway → Catalog**. It lists the virtual servers that offer
you at least one tool, with:

- **Tools:** how many it has, and how many of them are not available to
  you yet;
- **Your account:** "Nothing to connect", or "Connect your account" with
  the target systems that need your own account first
  ([My connections](#4-my-connections));
- **Client:** **Set up**, which opens the virtual server.

**Search the catalog** finds virtual servers and tools by name or
description. By default you see only what you can use; **Show all tools**
(or "Also show tools you cannot use yet") lists the rest too, each with why
you cannot use it and what to do, so you know what to ask for. If the
catalog says "No tools available to you yet", show all tools and ask your
administrator for access to the ones you need.

### A virtual server's page

Choosing **Set up** opens the virtual server with three parts:

1. **Connect your account,** when some of its tools act with your own
   account at their target system and you have not connected it yet: one
   **Connect your … account** button per target system
   ([My connections](#4-my-connections)).
2. **Connect your client:** the **MCP URL** with **Copy MCP URL**, and one
   tab per client (Claude, Cursor, VS Code, Other clients) with its install
   link, command and configuration, each with a copy button
   ([next section](#3-connect-your-mcp-client)).
3. **Tools,** with "Can you use it?" and the next step for each tool:

   | State                | Next step                                                                       |
   | -------------------- | ------------------------------------------------------------------------------- |
   | Ready                | Call it from your client                                                        |
   | Connect your account | Connect your account at the target system above, then call it                   |
   | No access            | Ask your administrator for access to this tool                                  |
   | Awaiting approval    | Its server changed it; it works again once an administrator approves the change |
   | Stopped for you      | An administrator stopped your access to tools; ask why                          |
   | Stopped              | An administrator stopped this tool; ask when it returns                         |
   | Server not reachable | Try again later, or tell your administrator if it persists                      |

## 3. Connect your MCP client

The **Connect your client** part of a virtual server's page shows the
exact setup for each client. The examples below use the virtual server
`jira-tools` at `https://fundus.example.com`; copy the name and URL the
page shows you.

Your client must support MCP over Streamable HTTP with OAuth sign-in, in
the protocol version the gateway serves, `2026-07-28`. Whether a given
version of Claude, Cursor or VS Code does has not been checked for every
release yet; if a client cannot connect, ask your administrator. The first time it connects, a
browser window opens: sign in with your organisation account and allow the
access for the client. There is no key or password to copy.

### Claude Code

```bash
claude mcp add --transport http jira-tools 'https://fundus.example.com/api/gateway/v1/mcp/jira-tools'
```

or in the project's `.mcp.json`:

```json
{
  "mcpServers": {
    "jira-tools": { "type": "http", "url": "https://fundus.example.com/api/gateway/v1/mcp/jira-tools" }
  }
}
```

Then run `/mcp` in Claude Code and choose the server to sign in.

### Claude Desktop and claude.ai

Add the MCP URL as a **custom connector** in Claude's settings
(**Connectors → Add custom connector**), then **Connect** to sign in.
Claude connects to custom connectors from Anthropic's cloud, so this works
only if your organisation's gateway is reachable from the internet; ask
your administrator. Claude Code connects from your own machine and has no
such requirement.

### Cursor

Use **Add to Cursor** on the Cursor tab, or add to
`~/.cursor/mcp.json`:

```json
{ "mcpServers": { "jira-tools": { "url": "https://fundus.example.com/api/gateway/v1/mcp/jira-tools" } } }
```

Cursor shows the server in **Settings → MCP** with a button to sign in.

### VS Code

Use **Add to VS Code** on the VS Code tab, or run:

```bash
code --add-mcp '{"name":"jira-tools","type":"http","url":"https://fundus.example.com/api/gateway/v1/mcp/jira-tools"}'
```

or add to the workspace's `.vscode/mcp.json`:

```json
{
  "servers": {
    "jira-tools": { "type": "http", "url": "https://fundus.example.com/api/gateway/v1/mcp/jira-tools" }
  }
}
```

Start the server from the `MCP: List Servers` command; VS Code asks you to
sign in.

### Other clients

Any MCP client that supports Streamable HTTP and OAuth sign-in works with
the MCP URL. Many read an `mcpServers` entry like the Claude Code example.

### Remove a client's access

In the platform, **My applications** lists the clients you allowed;
revoking one signs that client out at once. Removing the server from the
client alone does not revoke its access.

## 4. My connections

Some tools act in a target system (such as Jira) with **your own account**
there, so the target system's permissions and history stay yours. Connect
it once, in either of two ways:

- **Before the first call:** on the virtual server's page in the catalog,
  choose **Connect your … account**.
- **When a call asks for it:** the gateway refuses the call with a message
  that your account is not connected and a link. Open the link (it leads to
  **Gateway → My connections** for that server) and choose **Connect
  account**. Opening My connections without such a link shows your
  existing connections only; new ones start from the catalog or the link.

You are sent to the target system to sign in and allow the access, then
back to **My connections**, which says "Account connected" (or why it did
not work, with a way to start again). Then call the tool again. If you
registered the server and it waited for your connection, but it did not
list its tools with your account, the page says so and names the reason;
the server keeps waiting until a connection lets it list them.

**My connections** lists every account the gateway holds for you, with
its status, when you connected it and when it was last used:

- **Active:** your calls use it.
- **Connect again:** the target system no longer accepts it (it expired or
  the server changed). Choose **Connect again**.
- **Revoke** asks the target system to withdraw the gateway's access and
  deletes your tokens from the gateway at once. Calls to that server are
  refused until you connect again.

Only you see your connections. The gateway uses them only for your own
calls.

In a **demo**, a trial with invented data, nobody connects an account or an
MCP server of their own. The page says so in place of the button, with a
link to ask about it when the operator set one. What the demo came with
works.

## 5. When a call is blocked

The gateway refuses a call with a message that says why and what to do.
Your assistant usually shows it; the code helps your administrator.

| Code          | What the message says                                                       | What to do                                                                                         |
| ------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `-31001`      | Calling the tool needs a permission you do not have                         | Ask an administrator of the Gateway to grant it; the catalog shows which tools you can use         |
| `-31002`      | The tool (or its server) is not approved, e.g. after its definition changed | Wait until an administrator approves it                                                            |
| `-31003`      | An administrator has stopped the tool, its server or your access            | Ask your administrator; stops are deliberate, often during an incident                             |
| `-31004`      | Your account at the target system is not connected, or no longer accepted   | Open the link in the message, connect your account ([My connections](#4-my-connections)) and retry |
| `-31004`      | The gateway could not get the target system's credential                    | Ask an administrator: the server's credential needs fixing                                         |
| `-31005`      | The target system did not answer, or has not been reachable recently        | Try again later; tell your administrator if it persists                                            |
| `-31006`      | The answer was larger than the gateway allows                               | Ask for less at once (a narrower search, fewer results)                                            |
| `-31007`      | The tool asked for input the gateway does not pass on                       | Tell the tool's owner; the tool needs to change                                                    |
| `-32602`      | The request did not fit the tool's input                                    | Rephrase the request; if it keeps failing, report the tool                                         |
| sign-in       | The client is asked to sign in again (`401`)                                | Sign in again in the browser window; your access may have been revoked or expired                  |
| `gateway.use` | Using the gateway needs a permission                                        | Ask an administrator of your organisation for access to the Gateway                                |

Administrators can look the call up in the audit log, where it shows the
same reason and the next step.

## 6. What is recorded about you

For every call, the gateway records which tool was called, whether it was
allowed and how it ended, under a **pseudonym** instead of your name, and
the MCP client you used under a label such as "Client 2" (or "Console") instead of its name.
It never records what you sent to the tool or what the tool answered.
Finding out who is behind a pseudonym needs two people to agree and is
itself recorded. The details are in
[Data and pseudonymisation](./data-protection.md); your organisation's
data protection officer can tell you more.

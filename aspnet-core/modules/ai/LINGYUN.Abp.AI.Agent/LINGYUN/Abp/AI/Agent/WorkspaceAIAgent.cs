using LINGYUN.Abp.AI.Workspaces;
using Microsoft.Agents.AI;
using Microsoft.Extensions.AI;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace LINGYUN.Abp.AI.Agent;
public class WorkspaceAIAgent : DelegatingAIAgent
{
    protected AIAgent InnerAgent { get; }
    protected WorkspaceDefinition? Workspace { get; }
    public WorkspaceAIAgent(AIAgent innerAgent, WorkspaceDefinition? workspace)
        : base(innerAgent)
    {
        InnerAgent = innerAgent;
        Workspace = workspace;
    }



    protected override Task<AgentResponse> RunCoreAsync(IEnumerable<ChatMessage> messages, AgentSession? thread = null, AgentRunOptions? options = null, CancellationToken cancellationToken = default)
    {
        return InnerAgent.RunAsync(GetChatMessages(messages), thread, options, cancellationToken);
    }

    protected override IAsyncEnumerable<AgentResponseUpdate> RunCoreStreamingAsync(IEnumerable<ChatMessage> messages, AgentSession? thread = null, AgentRunOptions? options = null, CancellationToken cancellationToken = default)
    {
        return InnerAgent.RunStreamingAsync(GetChatMessages(messages), thread, options, cancellationToken);
    }

    protected virtual IEnumerable<ChatMessage> GetChatMessages(IEnumerable<ChatMessage> messages)
    {
        var unionMessages = new List<ChatMessage>();

        if (Workspace != null)
        {
            if (!Workspace.SystemPrompt.IsNullOrWhiteSpace())
            {
                unionMessages.Add(new ChatMessage(ChatRole.System, Workspace.SystemPrompt));
            }
            if (!Workspace.Instructions.IsNullOrWhiteSpace())
            {
                unionMessages.Add(new ChatMessage(ChatRole.System, Workspace.Instructions));
            }
        }
        return unionMessages.Union(messages);
    }
}

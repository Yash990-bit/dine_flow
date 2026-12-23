from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import END, START, StateGraph
from app.agent.nodes import RestaurantAgentNodes
from app.agent.state import AgentState


def build_restaurant_agent_graph(
    nodes: RestaurantAgentNodes,
    checkpointer: object | None = None,
):
    graph = StateGraph(AgentState)

    graph.add_node("authentication_context_loader", nodes.authentication_context_loader)
    graph.add_node("restaurant_context_loader", nodes.restaurant_context_loader)
    graph.add_node("request_classifier", nodes.request_classifier)
    graph.add_node("request_planner", nodes.request_planner)
    graph.add_node("extraction_context_loader", nodes.extraction_context_loader)
    graph.add_node("menu_extraction_handler", nodes.menu_extraction_handler)
    graph.add_node("existing_menu_retrieval", nodes.existing_menu_retrieval)
    graph.add_node("duplicate_analysis", nodes.duplicate_analysis)
    graph.add_node("category_analysis", nodes.category_analysis)
    graph.add_node("restaurant_data_retrieval", nodes.restaurant_data_retrieval)
    graph.add_node("response_validator", nodes.response_validator)
    graph.add_node("error_handler", nodes.error_handler)
    graph.add_node("response_generator", nodes.response_generator)

    # Phase 7 Approval-Gated Write Nodes
    graph.add_node("action_proposal_builder", nodes.approval_nodes.action_proposal_builder)
    graph.add_node("approval_request_creator", nodes.approval_nodes.approval_request_creator)
    graph.add_node("human_approval", nodes.approval_nodes.human_approval)
    graph.add_node("approved_mcp_executor", nodes.approval_nodes.approved_mcp_executor)

    graph.add_edge(START, "authentication_context_loader")
    graph.add_conditional_edges(
        "authentication_context_loader",
        lambda s: "error_handler" if s.get("error_metadata") else "restaurant_context_loader",
        {"error_handler": "error_handler", "restaurant_context_loader": "restaurant_context_loader"},
    )
    graph.add_conditional_edges(
        "restaurant_context_loader",
        lambda s: "error_handler" if s.get("error_metadata") else "request_classifier",
        {"error_handler": "error_handler", "request_classifier": "request_classifier"},
    )
    graph.add_edge("request_classifier", "request_planner")

    def _route_after_planner(state: AgentState) -> str:
        intent = state.get("detected_intent")
        if intent in ("write_menu_item", "write_restaurant_profile", "write_menu_draft"):
            return "action_proposal_builder"
        if intent in ("extraction_analysis", "duplicate_check"):
            return "extraction_context_loader"
        if intent == "menu_lookup":
            return "existing_menu_retrieval"
        if intent == "category_analysis":
            return "category_analysis"
        if intent == "restaurant_summary":
            return "restaurant_data_retrieval"
        return "response_validator"

    graph.add_conditional_edges(
        "request_planner",
        _route_after_planner,
        {
            "action_proposal_builder": "action_proposal_builder",
            "extraction_context_loader": "extraction_context_loader",
            "existing_menu_retrieval": "existing_menu_retrieval",
            "category_analysis": "category_analysis",
            "restaurant_data_retrieval": "restaurant_data_retrieval",
            "response_validator": "response_validator",
        },
    )

    graph.add_conditional_edges(
        "action_proposal_builder",
        lambda s: "error_handler" if s.get("error_metadata") else "approval_request_creator",
        {"error_handler": "error_handler", "approval_request_creator": "approval_request_creator"},
    )
    graph.add_conditional_edges(
        "approval_request_creator",
        lambda s: "error_handler" if s.get("error_metadata") else "human_approval",
        {"error_handler": "error_handler", "human_approval": "human_approval"},
    )
    graph.add_conditional_edges(
        "human_approval",
        lambda s: "approved_mcp_executor" if s.get("approval_status") == "APPROVED" else "response_generator",
        {"approved_mcp_executor": "approved_mcp_executor", "response_generator": "response_generator"},
    )
    graph.add_conditional_edges(
        "approved_mcp_executor",
        lambda s: "error_handler" if s.get("error_metadata") else "response_generator",
        {"error_handler": "error_handler", "response_generator": "response_generator"},
    )

    graph.add_edge("extraction_context_loader", "menu_extraction_handler")
    graph.add_conditional_edges(
        "menu_extraction_handler",
        lambda s: "existing_menu_retrieval" if s.get("detected_intent") == "duplicate_check" else "response_validator",
        {"existing_menu_retrieval": "existing_menu_retrieval", "response_validator": "response_validator"},
    )
    graph.add_conditional_edges(
        "existing_menu_retrieval",
        lambda s: "duplicate_analysis" if s.get("detected_intent") == "duplicate_check" else "response_validator",
        {"duplicate_analysis": "duplicate_analysis", "response_validator": "response_validator"},
    )
    graph.add_edge("duplicate_analysis", "response_validator")
    graph.add_edge("category_analysis", "response_validator")
    graph.add_edge("restaurant_data_retrieval", "response_validator")

    graph.add_edge("response_validator", "response_generator")
    graph.add_edge("response_generator", END)
    graph.add_edge("error_handler", END)

    return graph.compile(checkpointer=checkpointer or MemorySaver())

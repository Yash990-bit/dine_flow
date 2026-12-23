class GroqProviderError(Exception):
    def __init__(self, code: str, message: str, retryable: bool = False) -> None:
        self.code = code
        self.message = message
        self.retryable = retryable
        super().__init__(message)


class GroqAuthError(GroqProviderError):
    def __init__(self, message: str = "AI provider authentication failed.") -> None:
        super().__init__("AI_AUTH_ERROR", message, retryable=False)


class GroqRateLimitError(GroqProviderError):
    def __init__(
        self,
        message: str = "AI provider rate limit exceeded. Please retry shortly.",
        retry_after_seconds: float | None = None,
    ) -> None:
        self.retry_after_seconds = retry_after_seconds
        super().__init__("AI_RATE_LIMIT", message, retryable=True)


class GroqTimeoutError(GroqProviderError):
    def __init__(self, message: str = "AI provider request timed out.") -> None:
        super().__init__("AI_TIMEOUT", message, retryable=True)


class GroqInvalidOutputError(GroqProviderError):
    def __init__(self, message: str = "AI provider returned invalid structured output.") -> None:
        super().__init__("AI_INVALID_OUTPUT", message, retryable=False)

export class ApiError extends Error {
  status: number;
  code: string;
  fields?: Record<string, string>;

  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export function errorResponse(error: unknown): Response {
  if (error instanceof ApiError) {
    return Response.json(
      {
        success: false,
        error: error.code,
        message: error.message,
        ...(error.fields ? { fields: error.fields } : {}),
      },
      { status: error.status },
    );
  }

  console.error("[api] unexpected error:", error);
  return Response.json(
    {
      success: false,
      error: "INTERNAL_ERROR",
      message: "Something went wrong on our side. Please try again.",
    },
    { status: 500 },
  );
}

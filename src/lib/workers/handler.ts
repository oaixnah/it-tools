import type { ToolExecutionResult, ToolProgress } from "@/lib/tools/types";

export interface WorkerHandlerContext {
  readonly id: string;
  postProgress(progress: ToolProgress): void;
  postResponse(
    result: ToolExecutionResult<unknown>,
    transfers?: Transferable[],
  ): void;
}

export type WorkerHandler<Request extends { id: string }> = (
  request: Request,
  context: WorkerHandlerContext,
) => void | Promise<void>;

interface WorkerMessageScope {
  onmessage: ((event: MessageEvent<unknown>) => unknown) | null;
  postMessage(message: unknown, transfer?: Transferable[]): void;
}

const registeredHandlers = new Map<string, WorkerHandler<{ id: string }>>();

export function registerWorkerHandler<Request extends { id: string }>(
  handlerName: string,
  handler: WorkerHandler<Request>,
): void {
  if (registeredHandlers.has(handlerName)) {
    throw new Error(`Worker handler "${handlerName}" is already registered.`);
  }
  registeredHandlers.set(handlerName, handler as WorkerHandler<{ id: string }>);

  const scope = self as unknown as WorkerMessageScope;
  scope.onmessage = async (event: MessageEvent<unknown>) => {
    const request = event.data as Request;
    const id = request.id;
    const context: WorkerHandlerContext = {
      id,
      postProgress(progress) {
        scope.postMessage({ id, progress });
      },
      postResponse(result, transfers) {
        const response = { id, result };
        if (transfers === undefined) {
          scope.postMessage(response);
        } else {
          scope.postMessage(response, transfers);
        }
      },
    };
    await handler(request, context);
  };
}

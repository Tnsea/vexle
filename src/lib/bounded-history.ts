export class BoundedHistory<T> {
  private readonly past: T[] = [];
  private readonly future: T[] = [];

  constructor(private readonly limit: number) {
    if (!Number.isInteger(limit) || limit < 1) {
      throw new Error("History limit must be a positive integer.");
    }
  }

  get canUndo() {
    return this.past.length > 0;
  }

  get canRedo() {
    return this.future.length > 0;
  }

  get undoCount() {
    return this.past.length;
  }

  get redoCount() {
    return this.future.length;
  }

  record(stateBeforeOperation: T) {
    this.past.push(stateBeforeOperation);
    if (this.past.length > this.limit) this.past.shift();
    this.future.length = 0;
  }

  undo(currentState: T) {
    const previous = this.past.pop();
    if (previous === undefined) return null;
    this.future.push(currentState);
    if (this.future.length > this.limit) this.future.shift();
    return previous;
  }

  redo(currentState: T) {
    const next = this.future.pop();
    if (next === undefined) return null;
    this.past.push(currentState);
    if (this.past.length > this.limit) this.past.shift();
    return next;
  }

  clear() {
    this.past.length = 0;
    this.future.length = 0;
  }
}

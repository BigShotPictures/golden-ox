import ReactDOM from "react-dom";

export function mountStatus(container: HTMLElement) {
  return ReactDOM.render(<span>Ready</span>, container);
}

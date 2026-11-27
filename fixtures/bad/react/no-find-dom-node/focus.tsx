import ReactDOM from "react-dom";

export function findNode(input: React.Component) {
  return ReactDOM.findDOMNode(input);
}

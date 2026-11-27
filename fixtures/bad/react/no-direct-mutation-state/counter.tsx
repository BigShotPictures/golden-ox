import { Component } from "react";

export class Counter extends Component {
  state = { count: 0 };

  increment() {
    this.state.count += 1;
  }

  render() {
    return <span>{this.state.count}</span>;
  }
}

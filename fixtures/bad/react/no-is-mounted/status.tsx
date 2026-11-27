import { Component } from "react";

export class Status extends Component {
  update() {
    if (this.isMounted()) {
      this.forceUpdate();
    }
  }

  render() {
    return <span>Ready</span>;
  }
}

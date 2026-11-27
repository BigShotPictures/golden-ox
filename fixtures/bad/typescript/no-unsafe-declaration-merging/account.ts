export interface Account {
  balance: number;
}

export class Account {
  close() {
    return this.balance;
  }
}

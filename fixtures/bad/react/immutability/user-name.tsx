export function UserName({ user }: { user: { name: string } }) {
  user.name = user.name.trim();

  return <span>{user.name}</span>;
}

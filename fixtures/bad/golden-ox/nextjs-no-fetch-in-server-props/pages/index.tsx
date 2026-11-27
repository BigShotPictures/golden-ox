export async function getServerSideProps() {
  const users: unknown = await (await fetch("/api/users")).json();
  return { props: { users } };
}

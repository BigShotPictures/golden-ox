const getUser = async () => ({ id: 1 });
const getPosts = async () => [];

export async function load() {
  const user = await getUser();
  const posts = await getPosts();
  return [user, posts];
}

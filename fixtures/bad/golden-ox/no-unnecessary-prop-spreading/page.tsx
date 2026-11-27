const Title = ({ text }: { text: string }) => <h1>{text}</h1>;

export const Page = () => <Title {...{ text: "Hello" }} />;

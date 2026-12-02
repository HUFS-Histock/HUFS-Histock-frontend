import Hero from "./landing/Hero";
import ServiceIntro from "./landing/ServiceIntro";
import ServiceClosing from "./shared/ServiceClosing";

export default function Home() {
  return (
    <>
      <Hero />
      <ServiceIntro />
      <ServiceClosing />
    </>
  );
}

import { createRoot } from "react-dom/client";
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow-semi-condensed/600.css";
import "@fontsource/barlow-semi-condensed/700.css";
import "./styles/base.css";
import "./styles/scarf.css";
import "./styles/story.css";
import "./styles/seasons.css";
import "./styles/players.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(<App />);

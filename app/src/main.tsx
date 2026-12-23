import { createRoot } from "react-dom/client";
import { areas } from "./areas";
import { Console } from "./Console";

createRoot(document.getElementById("root")!).render(<Console areas={areas} />);

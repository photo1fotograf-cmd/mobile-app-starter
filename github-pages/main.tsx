import { createRoot } from "react-dom/client";

import { Invitation } from "../src/components/invitation/Invitation";

// The same invitation as the app's home page, as one static page that works from any folder of any website.
const root = document.getElementById("root");
if (root) createRoot(root).render(<Invitation />);

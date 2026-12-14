import { checkHosted } from "./deployment/hosted.js";

await checkHosted(process.env);

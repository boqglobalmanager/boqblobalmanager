import { httpServerHandler } from "cloudflare:node";
import app from "./app.js";

const port = 8787;
app.listen(port);

export default httpServerHandler({ port });

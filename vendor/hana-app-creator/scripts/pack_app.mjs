#!/usr/bin/env node
import process from "node:process";
import { runAuthorTool } from "./author_tools.mjs";
runAuthorTool("extension-pack.mjs", ["--kind", "app", ...process.argv.slice(2)]);

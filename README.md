<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/1n4IhMkF0gmdj3f4C5Y8RLOE75BYaMgY1

## Run Locally

**Prerequisites:**  Node.js

1. Install dependencies:
   `npm install`
2. Create a file named `.env.local` in the project's root directory.
3. Add your Gemini API key to the `.env.local` file. It must start with `VITE_`:
   `VITE_GEMINI_API_KEY=YOUR_API_KEY_HERE`
4. Run the app:
   `npm run dev`


## Patch: overlay fix
- Added mask validation to prevent base photo from covering generated result when the mask is wrong or full-frame.
- If mask area is out of [0.5%, 28%] or touches edges, overlay is skipped and the pure generated image is returned.
- Feathering reduced to 2px and uses validated binary mask to limit blend strictly to face.
- File changed: `index.tsx` (function `composeImage` + helpers).

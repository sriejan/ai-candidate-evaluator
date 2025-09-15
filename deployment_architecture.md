# Deployment Architecture Plan

## Overview
This is a full-stack application consisting of:
- A React frontend client built with Vite
- A Node.js backend server using Express
- SQLite database for data storage
- Integration with external AI services (Gemini, AssemblyAI)

## Deployment Components

### 1. Client Application (React/Vite)
- **Deployment Platform**: Netlify
- **Build Process**: `npm run build` (creates dist folder)
- **Environment Variables**: 
  - `VITE_API_URL` - Points to deployed server URL
- **Static Assets**: All client-side code and assets

### 2. Server Application (Node.js/Express)
- **Deployment Platform**: Render/Heroku (platform supporting Node.js)
- **Port Configuration**: Uses PORT environment variable or defaults to 5050
- **Environment Variables**:
  - `GEMINI_API_KEY` - For Google Gemini integration
  - `ASSEMBLYAI_API_KEY` - For AssemblyAI transcription
  - `PORT` - Server port (important for deployment platforms)
- **Data Storage**: SQLite database (`server/data/app.db`)
- **File Storage**: Local file system (`server/uploads/`)
- **Entry Point**: `server/src/index.js`

## Architecture Diagram

```mermaid
graph TD
    A[User Browser] --> B[Netlify - React Client]
    B --> C{API Requests}
    C --> D[Render/Heroku - Node.js Server]
    D --> E[(SQLite Database)]
    D --> F[Local File Storage]
    D --> G[Gemini API]
    D --> H[AssemblyAI API]
```

## Deployment Flow

1. **Git Repository Setup**
   - Initialize Git repository
   - Commit all code
   - Push to remote repository (GitHub/GitLab)

2. **Server Deployment**
   - Deploy Node.js server to Render/Heroku
   - Configure environment variables
   - Note the deployed server URL

3. **Client Configuration**
   - Set `VITE_API_URL` to point to deployed server
   - Build React application

4. **Client Deployment**
   - Deploy React client to Netlify
   - Connect to GitHub/GitLab for continuous deployment

## Environment Variables

### Client Environment Variables
Create a `.env` file in the `client` directory with the following:
```
VITE_API_URL=https://your-deployed-server-url.com/api
```

For local development, you can use:
```
VITE_API_URL=http://localhost:5050/api
```

### Server Environment Variables
Set the following environment variables in your server deployment platform:
```
GEMINI_API_KEY=your_actual_gemini_api_key
ASSEMBLYAI_API_KEY=your_actual_assemblyai_api_key
PORT=5050
```

## Git Repository Setup

### Initializing a Local Git Repository
To initialize a Git repository and commit the current code:

1. Navigate to the project root directory
2. Initialize Git repository:
   ```bash
   git init
   ```
3. Add all files to staging:
   ```bash
   git add .
   ```
4. Commit the files:
   ```bash
   git commit -m "Initial commit: Full-stack talent evaluation application"
   ```

### Creating a Remote Repository
1. Go to GitHub/GitLab and create a new repository
2. Do not initialize the repository with a README, .gitignore, or license
3. Note the repository URL (e.g., `https://github.com/your-username/your-repo-name.git`)

### Pushing to Remote Repository
1. Add the remote origin:
   ```bash
   git remote add origin https://github.com/your-username/your-repo-name.git
   ```
2. Push the code:
   ```bash
   git push -u origin main
   ```

If your default branch is named differently (e.g., master), use that instead of main.

## Netlify Deployment Setup

### Initial Setup
1. Create a Netlify account at https://netlify.com
2. Log in to your Netlify dashboard
3. Click "New site from Git"
4. Connect to your Git provider (GitHub/GitLab)
5. Select your repository

### Build Settings
Configure the following build settings:
- **Base directory**: `client`
- **Build command**: `npm run build`
- **Publish directory**: `dist`

### Environment Variables
In the Netlify dashboard, go to Site settings > Build & deploy > Environment:
- Add `VITE_API_URL` with the value of your deployed server URL (e.g., `https://your-server.onrender.com/api`)

### Continuous Deployment
Once connected, Netlify will automatically deploy your site whenever you push changes to your repository.

To set up continuous deployment:
1. After connecting your repository, Netlify will automatically detect the build settings
2. Confirm the detected settings or adjust as needed:
   - Base directory: `client`
   - Build command: `npm run build`
   - Publish directory: `dist`
3. Click "Deploy site"
4. Netlify will build and deploy your site
5. Future pushes to your repository will trigger automatic deployments

### Manual Deployment
For manual deployment, you can:
1. Build the client locally: `cd client && npm run build`
2. Drag and drop the `client/dist` folder to your Netlify dashboard
3. Or use the Netlify CLI:
   ```bash
   npm install -g netlify-cli
   cd client
   netlify deploy --prod
   ```

## Server Deployment Strategy

### Option 1: Render Deployment
1. Create a Render account
2. Connect your GitHub/GitLab repository
3. Create a new Web Service
4. Configure the following settings:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Root Directory**: `server`
   - **Environment Variables**:
     - `GEMINI_API_KEY`: Your actual Gemini API key
     - `ASSEMBLYAI_API_KEY`: Your actual AssemblyAI API key
     - `PORT`: 5050 (or let Render auto-assign)
5. Deploy the service
6. Note the generated URL for configuring the client

### Option 2: Heroku Deployment
1. Create a Heroku account
2. Install Heroku CLI
3. Login to Heroku CLI: `heroku login`
4. Navigate to the server directory: `cd server`
5. Create a new Heroku app: `heroku create your-app-name`
6. Set environment variables:
   ```
   heroku config:set GEMINI_API_KEY=your_actual_gemini_api_key
   heroku config:set ASSEMBLYAI_API_KEY=your_actual_assemblyai_api_key
   ```
7. Deploy: `git push heroku main`
8. Note the generated URL for configuring the client

## Testing Deployed Application Functionality

### Pre-deployment Testing
Before deploying, test the application locally:
1. Start the server: `cd server && npm run dev`
2. In another terminal, start the client: `cd client && npm run dev`
3. Verify all functionality works correctly:
   - Uploading CV files (PDF/DOCX)
   - Uploading interview videos
   - Entering scope-of-work text
   - Viewing candidate evaluations
   - Comparing candidates
   - Benchmarking functionality

### Post-deployment Testing
After deployment, test the live application:
1. Visit your deployed Netlify URL
2. Verify the client loads correctly
3. Test API connectivity:
   - Try accessing the health endpoint: `https://your-server-url.com/api/health`
   - Verify it returns `{ "ok": true }`
4. Test core functionality:
   - Upload a test CV file
   - Verify it processes correctly
   - Check that candidate evaluations are displayed
   - Test the comparison feature
5. Check for console errors:
   - Open browser developer tools
   - Look for any JavaScript errors
   - Check network tab for failed API requests

### Troubleshooting Common Issues
1. **API Connection Errors**:
   - Verify `VITE_API_URL` is correctly set in Netlify environment variables
   - Check that the server is running and accessible
   - Ensure CORS is properly configured (should already be handled)

2. **Missing Environment Variables**:
   - Check that all required API keys are set in the server deployment
   - Verify no placeholder values remain

3. **File Upload Issues**:
   - Check server logs for file processing errors
   - Verify file size limits are appropriate
   - Ensure the uploads directory is writable

4. **Database Issues**:
   - Verify the SQLite database is properly persisted
   - Check server logs for database connection errors

## Security Considerations

- API keys must be kept secure and never exposed in client-side code
- Server-side API keys should be configured as environment variables
- No sensitive data should be stored in client-side code
- SQLite database will be persisted on the server deployment platform

## Database Persistence

Since the application uses SQLite, which stores data in a file, you'll need to ensure the database file persists across deployments:

### For Render:
- Use Render's disk storage feature
- Configure the `server/data/` directory as a persistent volume

### For Heroku:
- SQLite is not recommended for production on Heroku due to ephemeral filesystem
- Consider migrating to PostgreSQL for production deployments
- If using SQLite, you'll need to implement a backup/restore mechanism

## File Storage Considerations

Uploaded files are stored in the `server/uploads/` directory. Similar to the database, you'll need to ensure persistence:

### For Render:
- Configure the `server/uploads/` directory as a persistent volume

### For Heroku:
- Files will be lost on each deployment due to ephemeral filesystem
- Consider using external storage like AWS S3 for production deployments
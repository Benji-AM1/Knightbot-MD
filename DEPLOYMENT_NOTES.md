# School LMS & Website Deployment Notes

This section provides basic guidelines for deploying the School LMS & Website application.

## Prerequisites

*   Node.js (LTS version recommended, check `package.json` engines if specified)
*   MongoDB (an accessible instance, e.g., MongoDB Atlas, self-hosted, or Docker container)
*   NPM or Yarn for package management

## Environment Variables

The application requires the following environment variables to be set in the deployment environment. These can typically be configured through your hosting provider's dashboard or an environment management system. **Do not commit sensitive credentials to your Git repository.** Refer to `.env.example` for a template.

*   `PORT`: The port on which the application server will listen (e.g., `3000`, or automatically assigned by the host).
*   `MONGODB_URI`: The connection string for your MongoDB database.
    *   *Example for local development (if different from dev db)*: `mongodb://localhost:27017/school_lms_production_db`
    *   *Example for MongoDB Atlas*: `mongodb+srv://<username>:<password>@yourcluster.mongodb.net/school_lms_prod_db?retryWrites=true&w=majority`
*   `JWT_SECRET`: A strong, unique, and random secret key used for signing JSON Web Tokens. This should be kept highly confidential.
*   `SESSION_SECRET`: A strong, unique, and random secret key used for signing session cookies. This should also be kept highly confidential.
*   `NODE_ENV`: Set this to `production`. This enables certain optimizations and security features within Express and its middleware (e.g., secure cookies, caching, less verbose error messages).

## Installation Steps

1.  **Clone Repository**: Obtain the application code on your deployment server.
    ```bash
    git clone <repository_url>
    cd <project_directory>
    ```
2.  **Install Dependencies**: Install only production dependencies.
    ```bash
    npm install --omit=dev
    # or if using an older npm version: npm install --production
    # or yarn install --production
    ```
3.  **Set Environment Variables**: Configure the environment variables listed above on your deployment platform.

## Running the Application

*   **Standard Start**: The `package.json` includes a `start` script:
    ```json
    "scripts": {
      "start": "node app.js"
    }
    ```
    You can typically run the application using:
    ```bash
    npm start
    ```
*   **Process Manager (Recommended for Production)**: For robustness, auto-restarts, and better resource management in production, use a process manager like PM2.
    *   **PM2 Example**:
        ```bash
        # Install PM2 globally (if not already installed)
        npm install pm2 -g

        # Start the application with PM2
        pm2 start app.js --name "school-lms-app" -i 0 # '-i 0' will use all available CPUs

        # Optional: To make PM2 restart on server reboot
        pm2 startup
        pm2 save
        ```

## Procfile (for PaaS like Heroku)

A `Procfile` might be used by your Platform-as-a-Service provider. A typical one would be:
```Procfile
web: node app.js
```
(The existing `Procfile` in this repository is `worker: npm start`. If this application is meant to be a web server, `web: node app.js` or `web: npm start` is more conventional.)

## Static Assets & File Uploads

*   **Static Assets**: Files in the `public/` directory (CSS, client-side JS, images) are served by Express using `express.static`. In a high-traffic production environment, consider offloading static asset serving to a CDN or a reverse proxy like Nginx.
*   **File Uploads**: User-uploaded files (assignment submissions, course materials) are currently stored in the `uploads/` directory on the server's filesystem.
    *   **Permissions**: The application process must have write permissions to the `uploads/` directory and its subdirectories.
    *   **Persistence**: If deploying to an environment with an ephemeral filesystem (e.g., Heroku dynos without persistent storage add-ons, some Docker container setups), files uploaded to the local filesystem will be lost on restarts or redeployments. For persistent file storage in such environments, you **must** use a cloud-based storage solution (e.g., AWS S3, Google Cloud Storage, Azure Blob Storage, Cloudinary) and modify the file upload logic in `studentRoutes.js` (for submissions) and `teacherRoutes.js` (for materials) to use the chosen service's SDK.

## Security Best Practices

*   **HTTPS**: **Always** serve the application over HTTPS in production. This is typically configured at the load balancer, reverse proxy (e.g., Nginx, Caddy), or via your hosting platform's settings.
*   **Helmet**: The `helmet` middleware has been added to `app.js` to set various important security-related HTTP headers. Review its default configuration and customize if necessary for your specific security policies.
*   **Database Security**: Ensure your MongoDB instance is secured (strong credentials, IP whitelisting/VPC peering, TLS/SSL encryption for connections).
*   **Secrets Management**: Store all secrets (API keys, `JWT_SECRET`, `SESSION_SECRET`, database credentials) securely using your deployment platform's secret management tools or environment variables. Never hardcode them or commit them to your version control system.
*   **Input Validation**: All user inputs should be validated on the server-side to prevent common web vulnerabilities. While basic validation is present, consider more comprehensive validation libraries (e.g., Joi, express-validator).
*   **Rate Limiting**: Implement rate limiting (e.g., using `express-rate-limit`) on sensitive endpoints like login, registration, and form submissions to protect against brute-force attacks and denial-of-service.
*   **CSRF Protection**: For web applications using sessions/cookies for authentication, implement CSRF (Cross-Site Request Forgery) protection (e.g., using `csurf` middleware or by implementing double submit cookie pattern). This is important for any route that performs state-changing operations via POST requests from web forms.

## Logging & Monitoring

*   The application currently uses `console.log` and `console.error`. For production, integrate a more robust logging solution (e.g., Winston, Pino) that supports different log levels, structured logging, and can output to files or integrate with centralized log management services (e.g., ELK stack, Splunk, Papertrail).
*   Set up monitoring for application performance, error rates, and server health.

## Backups

*   **Database**: Implement a regular backup strategy for your MongoDB database.
*   **Uploaded Files**: If storing uploaded files on the server's filesystem (not recommended for all production environments, see "Persistence" above), ensure this directory is included in your server backup strategy.

This document provides a starting point. Deployment strategies can vary significantly based on the chosen hosting environment and infrastructure. Always consult your hosting provider's documentation for specific best practices.

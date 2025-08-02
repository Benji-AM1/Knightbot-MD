# Deployment Guide for Sunny Valley Elementary School Website

## Table of Contents
- [Prerequisites](#prerequisites)
- [Local Development Setup](#local-development-setup)
- [Customization](#customization)
- [Content Management](#content-management)
- [Performance Optimization](#performance-optimization)
- [Accessibility Testing](#accessibility-testing)
- [Deployment Options](#deployment-options)
- [Maintenance](#maintenance)
- [Troubleshooting](#troubleshooting)

## Prerequisites

Before deploying the website, ensure you have:

- Web server with PHP support (optional, for forms)
- SSL certificate for HTTPS
- Domain name configured
- FTP/SFTP access to your web server
- Modern web browser for testing
- Basic knowledge of HTML, CSS, and JavaScript

## Local Development Setup

### Option 1: Using Node.js (Recommended)

1. **Install Node.js** (version 16 or higher)
   ```bash
   # Download from https://nodejs.org/
   ```

2. **Clone or download the website files**
   ```bash
   git clone <repository-url>
   cd sunny-valley-elementary-website
   ```

3. **Install development dependencies**
   ```bash
   npm install
   ```

4. **Start local development server**
   ```bash
   npm run dev
   ```
   This will start a local server with live reload at `http://localhost:3000`

### Option 2: Simple HTTP Server

1. **Using Python** (if installed)
   ```bash
   python -m http.server 3000
   ```

2. **Using PHP** (if installed)
   ```bash
   php -S localhost:3000
   ```

## Customization

### 1. School Branding

#### Update School Information
Edit the following files to change school details:

**index.html** and all page files:
- School name: `Sunny Valley Elementary`
- Motto: `Excellence in Education`
- Contact information
- Address and phone numbers

#### Update Colors and Styling
Edit `assets/css/main.css`:

```css
:root {
    --primary-color: #2c5aa0;    /* Main blue color */
    --secondary-color: #f39c12;  /* Orange accent */
    --accent-color: #27ae60;     /* Green highlights */
    /* Update these to match your school colors */
}
```

#### Replace Logo and Images
1. Replace `assets/images/school-logo.png` with your school logo
2. Update hero images (`hero-1.jpg`, `hero-2.jpg`, `hero-3.jpg`)
3. Replace staff photos and facility images
4. Ensure all images are optimized for web (recommended sizes in README.md)

### 2. Content Updates

#### Homepage Content
Edit `index.html`:
- Hero slider content
- Mission statement
- News articles
- Upcoming events
- Quick links

#### About Page Content
Edit `about.html`:
- School history
- Leadership team information
- Facility descriptions
- Accreditations

### 3. Contact Information
Update contact details in:
- Footer section (all pages)
- Contact page
- Header phone number
- Email addresses

## Content Management

### Adding News Articles

1. **Homepage News Section** (`index.html`):
```html
<article class="news-card">
    <img src="assets/images/news-new.jpg" alt="Description" class="news-image">
    <div class="news-content">
        <time class="news-date" datetime="2024-XX-XX">Date</time>
        <h3 class="news-title">Article Title</h3>
        <p class="news-excerpt">Brief description...</p>
        <a href="news-events.html#article-id" class="read-more">Read More</a>
    </div>
</article>
```

### Adding Events

1. **Homepage Events Section** (`index.html`):
```html
<div class="event-item">
    <div class="event-date">
        <span class="event-month">Month</span>
        <span class="event-day">Day</span>
    </div>
    <div class="event-details">
        <h3 class="event-title">Event Title</h3>
        <p class="event-info">Event description</p>
        <span class="event-time">Time - Location</span>
    </div>
</div>
```

### Emergency Alerts

Use JavaScript to display emergency alerts:
```javascript
// Show emergency alert
SchoolWebsite.showEmergencyAlert('School closed due to weather', 'error');

// Types: 'warning', 'error', 'info', 'success'
```

## Performance Optimization

### 1. Image Optimization

```bash
# Install optimization tools
npm install -g imagemin-cli

# Optimize images
npm run optimize-images
```

### 2. CSS and JavaScript Minification

```bash
# Build optimized files
npm run build
```

This creates minified versions:
- `main.min.css`
- `responsive.min.css`  
- `main.min.js`
- `accessibility.min.js`

### 3. Enable Gzip Compression

Add to `.htaccess` (Apache) or server configuration:

```apache
# Enable Gzip compression
<IfModule mod_deflate.c>
    AddOutputFilterByType DEFLATE text/plain
    AddOutputFilterByType DEFLATE text/html
    AddOutputFilterByType DEFLATE text/xml
    AddOutputFilterByType DEFLATE text/css
    AddOutputFilterByType DEFLATE application/xml
    AddOutputFilterByType DEFLATE application/xhtml+xml
    AddOutputFilterByType DEFLATE application/rss+xml
    AddOutputFilterByType DEFLATE application/javascript
    AddOutputFilterByType DEFLATE application/x-javascript
</IfModule>
```

### 4. Browser Caching

Add to `.htaccess`:

```apache
# Set cache headers
<IfModule mod_expires.c>
    ExpiresActive on
    ExpiresByType text/css "access plus 1 year"
    ExpiresByType application/javascript "access plus 1 year"
    ExpiresByType image/png "access plus 1 year"
    ExpiresByType image/jpg "access plus 1 year"
    ExpiresByType image/jpeg "access plus 1 year"
</IfModule>
```

## Accessibility Testing

### 1. Automated Testing

```bash
# Test accessibility compliance
npm run accessibility-test

# Generate Lighthouse report
npm run lighthouse
```

### 2. Manual Testing Checklist

- [ ] Test keyboard navigation (Tab, Shift+Tab, Enter, Space, Arrow keys)
- [ ] Test with screen reader (NVDA, JAWS, VoiceOver)
- [ ] Verify color contrast ratios
- [ ] Test with 200% zoom
- [ ] Verify focus indicators are visible
- [ ] Test emergency alert functionality
- [ ] Verify skip links work properly

### 3. Accessibility Features Included

- WCAG 2.1 AA compliance
- Keyboard navigation support
- Screen reader compatibility
- High contrast mode support
- Reduced motion preferences
- Focus management
- ARIA labels and descriptions

## Deployment Options

### Option 1: Traditional Web Hosting

1. **Upload files via FTP/SFTP**
   - Upload all files to public_html or www directory
   - Ensure correct file permissions (644 for files, 755 for directories)

2. **Configure domain and SSL**
   - Point domain to hosting server
   - Install SSL certificate
   - Set up 301 redirects from HTTP to HTTPS

### Option 2: Content Delivery Network (CDN)

1. **GitHub Pages**
   ```bash
   # Push to GitHub repository
   git add .
   git commit -m "Deploy website"
   git push origin main
   
   # Enable GitHub Pages in repository settings
   ```

2. **Netlify**
   - Drag and drop website folder to Netlify
   - Or connect GitHub repository for automatic deployments

3. **Vercel**
   - Connect GitHub repository
   - Automatic deployments on push

### Option 3: Cloud Hosting

1. **AWS S3 + CloudFront**
2. **Google Cloud Storage**
3. **Azure Static Web Apps**

## Maintenance

### Regular Tasks

#### Weekly
- [ ] Update news articles and events
- [ ] Check for broken links
- [ ] Review contact information
- [ ] Test emergency alert system

#### Monthly
- [ ] Update staff information if needed
- [ ] Review and update calendars
- [ ] Check website analytics
- [ ] Test all forms and functionality

#### Quarterly
- [ ] Update student/staff photos
- [ ] Review accessibility compliance
- [ ] Update achievements and accreditations
- [ ] Backup website files

#### Annually
- [ ] Update copyright year
- [ ] Review all content for accuracy
- [ ] Update technology and browser support
- [ ] Conduct full accessibility audit

### Monitoring

#### Analytics Setup
1. Replace `GA_MEASUREMENT_ID` with your Google Analytics ID
2. Set up goal tracking for:
   - Contact form submissions
   - Newsletter signups
   - Virtual tour completions

#### Error Monitoring
- Set up 404 error tracking
- Monitor broken links
- Check form submission errors

## Troubleshooting

### Common Issues

#### Images Not Loading
- Check file paths are correct
- Verify image files exist in `assets/images/`
- Ensure proper file permissions
- Check image file formats (use JPG, PNG, SVG)

#### JavaScript Not Working
- Check browser console for errors
- Verify file paths in HTML
- Ensure JavaScript files are not blocked
- Test in multiple browsers

#### Mobile Display Issues
- Test responsive design on various devices
- Check viewport meta tag is present
- Verify CSS media queries
- Test touch interactions

#### Accessibility Issues
- Run automated accessibility tests
- Check keyboard navigation
- Verify screen reader compatibility
- Test high contrast mode

### Browser Compatibility

#### Supported Browsers
- Chrome 60+
- Firefox 55+
- Safari 12+
- Edge 79+

#### Testing Tools
- BrowserStack for cross-browser testing
- Can I Use for feature support
- Lighthouse for performance testing

### Performance Issues

#### Slow Loading
- Optimize images (compress, resize)
- Minify CSS and JavaScript
- Enable gzip compression
- Use CDN for static assets

#### Lighthouse Recommendations
- Implement suggested optimizations
- Monitor Core Web Vitals
- Optimize for mobile performance

## Support and Documentation

### Getting Help
- Check browser developer console for errors
- Review accessibility guidelines
- Test functionality in multiple browsers
- Consult web standards documentation

### Additional Resources
- [Web Content Accessibility Guidelines (WCAG)](https://www.w3.org/WAI/WCAG21/quickref/)
- [HTML Validator](https://validator.w3.org/)
- [CSS Validator](https://jigsaw.w3.org/css-validator/)
- [Lighthouse](https://developers.google.com/web/tools/lighthouse)

---

## Quick Deployment Checklist

Before going live:

- [ ] Test all pages and functionality
- [ ] Update all school-specific content
- [ ] Replace placeholder images
- [ ] Test contact forms
- [ ] Verify accessibility compliance
- [ ] Set up analytics tracking
- [ ] Configure SSL certificate
- [ ] Test emergency alert system
- [ ] Review SEO settings
- [ ] Create 404 error page
- [ ] Set up website monitoring
- [ ] Train staff on content updates

For additional support, refer to the README.md file or contact the development team.
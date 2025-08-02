/**
 * Accessibility Enhancement Script
 * WCAG 2.1 Compliance Features
 * Screen Reader Support, Keyboard Navigation, Focus Management
 */

(function() {
    'use strict';

    // ===== ACCESSIBILITY MANAGER =====
    const AccessibilityManager = {
        // Configuration
        config: {
            focusRingOffset: 2,
            reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
            highContrast: window.matchMedia('(prefers-contrast: high)').matches,
            darkMode: window.matchMedia('(prefers-color-scheme: dark)').matches
        },

        init: function() {
            this.setupFocusManagement();
            this.setupKeyboardNavigation();
            this.setupScreenReaderSupport();
            this.setupMotionPreferences();
            this.setupContrastPreferences();
            this.setupLiveRegions();
            this.monitorPreferences();
        },

        // ===== FOCUS MANAGEMENT =====
        setupFocusManagement: function() {
            let mouseUser = false;

            // Track mouse vs keyboard usage
            document.addEventListener('mousedown', () => {
                mouseUser = true;
            });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Tab') {
                    mouseUser = false;
                }
            });

            // Enhanced focus styles
            document.addEventListener('focusin', (e) => {
                if (!mouseUser) {
                    e.target.classList.add('keyboard-focus');
                }
                this.announceToScreenReader(this.getFocusAnnouncement(e.target));
            });

            document.addEventListener('focusout', (e) => {
                e.target.classList.remove('keyboard-focus');
            });

            // Focus trap for modals/dropdowns
            this.setupFocusTraps();
        },

        getFocusAnnouncement: function(element) {
            // Determine appropriate announcement for focused element
            const role = element.getAttribute('role');
            const ariaLabel = element.getAttribute('aria-label');
            const title = element.getAttribute('title');
            
            if (ariaLabel) return ariaLabel;
            if (title) return title;
            
            switch(element.tagName.toLowerCase()) {
                case 'button':
                    return `Button: ${element.textContent.trim()}`;
                case 'a':
                    return `Link: ${element.textContent.trim()}`;
                case 'input':
                    const inputType = element.type;
                    const label = this.getAssociatedLabel(element);
                    return `${inputType} field: ${label || element.placeholder || 'unlabeled'}`;
                default:
                    return element.textContent.trim();
            }
        },

        getAssociatedLabel: function(input) {
            const id = input.id;
            if (id) {
                const label = document.querySelector(`label[for="${id}"]`);
                if (label) return label.textContent.trim();
            }
            
            const parentLabel = input.closest('label');
            if (parentLabel) return parentLabel.textContent.trim();
            
            return null;
        },

        setupFocusTraps: function() {
            const trapContainers = document.querySelectorAll('[data-focus-trap]');
            
            trapContainers.forEach(container => {
                container.addEventListener('keydown', (e) => {
                    if (e.key === 'Tab') {
                        this.handleFocusTrap(e, container);
                    }
                });
            });
        },

        handleFocusTrap: function(e, container) {
            const focusableElements = container.querySelectorAll(
                'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
            );
            
            const firstElement = focusableElements[0];
            const lastElement = focusableElements[focusableElements.length - 1];

            if (e.shiftKey) {
                if (document.activeElement === firstElement) {
                    e.preventDefault();
                    lastElement.focus();
                }
            } else {
                if (document.activeElement === lastElement) {
                    e.preventDefault();
                    firstElement.focus();
                }
            }
        },

        // ===== KEYBOARD NAVIGATION =====
        setupKeyboardNavigation: function() {
            // Arrow key navigation for custom components
            this.setupArrowKeyNavigation();
            
            // Enhanced keyboard shortcuts
            this.setupKeyboardShortcuts();
            
            // Skip links enhancement
            this.enhanceSkipLinks();
        },

        setupArrowKeyNavigation: function() {
            // Navigation menu arrow keys
            const navMenus = document.querySelectorAll('[role="menubar"], .nav-menu');
            navMenus.forEach(menu => {
                const items = menu.querySelectorAll('[role="menuitem"], .nav-link');
                
                menu.addEventListener('keydown', (e) => {
                    const currentIndex = Array.from(items).indexOf(document.activeElement);
                    let nextIndex;

                    switch(e.key) {
                        case 'ArrowRight':
                        case 'ArrowDown':
                            e.preventDefault();
                            nextIndex = (currentIndex + 1) % items.length;
                            items[nextIndex].focus();
                            break;
                        case 'ArrowLeft':
                        case 'ArrowUp':
                            e.preventDefault();
                            nextIndex = (currentIndex - 1 + items.length) % items.length;
                            items[nextIndex].focus();
                            break;
                        case 'Home':
                            e.preventDefault();
                            items[0].focus();
                            break;
                        case 'End':
                            e.preventDefault();
                            items[items.length - 1].focus();
                            break;
                    }
                });
            });

            // Hero slider keyboard navigation
            const heroSlider = document.querySelector('.hero-slider');
            if (heroSlider) {
                heroSlider.setAttribute('role', 'region');
                heroSlider.setAttribute('aria-label', 'Hero image slider');
                heroSlider.setAttribute('tabindex', '0');
            }
        },

        setupKeyboardShortcuts: function() {
            document.addEventListener('keydown', (e) => {
                // Alt + M: Main content
                if (e.altKey && e.key === 'm') {
                    e.preventDefault();
                    const mainContent = document.getElementById('main-content') || document.querySelector('main');
                    if (mainContent) {
                        mainContent.focus();
                        this.announceToScreenReader('Jumped to main content');
                    }
                }

                // Alt + N: Navigation
                if (e.altKey && e.key === 'n') {
                    e.preventDefault();
                    const nav = document.querySelector('nav') || document.querySelector('.navigation');
                    if (nav) {
                        const firstLink = nav.querySelector('a, button');
                        if (firstLink) {
                            firstLink.focus();
                            this.announceToScreenReader('Jumped to navigation');
                        }
                    }
                }

                // Alt + S: Search
                if (e.altKey && e.key === 's') {
                    e.preventDefault();
                    const searchInput = document.getElementById('site-search');
                    if (searchInput) {
                        searchInput.focus();
                        this.announceToScreenReader('Jumped to search');
                    }
                }

                // Escape: Close any open dropdowns/modals
                if (e.key === 'Escape') {
                    this.closeAllDropdowns();
                }
            });
        },

        enhanceSkipLinks: function() {
            const skipLinks = document.querySelectorAll('.skip-link');
            skipLinks.forEach(link => {
                link.addEventListener('click', (e) => {
                    e.preventDefault();
                    const target = document.querySelector(link.getAttribute('href'));
                    if (target) {
                        target.focus();
                        target.scrollIntoView({ behavior: 'smooth' });
                    }
                });
            });
        },

        closeAllDropdowns: function() {
            // Close language dropdown
            const langDropdown = document.querySelector('.lang-dropdown');
            if (langDropdown) {
                langDropdown.classList.remove('active');
            }

            // Close mobile menu
            const mobileMenu = document.querySelector('.nav-menu');
            const mobileToggle = document.querySelector('.nav-toggle');
            if (mobileMenu && mobileMenu.classList.contains('active')) {
                mobileMenu.classList.remove('active');
                mobileToggle.classList.remove('active');
                mobileToggle.setAttribute('aria-expanded', 'false');
            }
        },

        // ===== SCREEN READER SUPPORT =====
        setupScreenReaderSupport: function() {
            // Add appropriate ARIA attributes
            this.addAriaAttributes();
            
            // Setup live regions
            this.setupLiveRegions();
            
            // Add descriptive text for complex elements
            this.addDescriptiveText();
        },

        addAriaAttributes: function() {
            // Hero slider
            const heroSlides = document.querySelectorAll('.hero-slide');
            heroSlides.forEach((slide, index) => {
                slide.setAttribute('role', 'tabpanel');
                slide.setAttribute('aria-label', `Slide ${index + 1} of ${heroSlides.length}`);
            });

            // News cards
            const newsCards = document.querySelectorAll('.news-card');
            newsCards.forEach(card => {
                card.setAttribute('role', 'article');
                const title = card.querySelector('.news-title');
                if (title) {
                    const titleId = 'news-title-' + Math.random().toString(36).substr(2, 9);
                    title.id = titleId;
                    card.setAttribute('aria-labelledby', titleId);
                }
            });

            // Quick link cards
            const quickLinks = document.querySelectorAll('.quick-link-card');
            quickLinks.forEach(link => {
                link.setAttribute('role', 'button');
                if (!link.getAttribute('aria-label')) {
                    const title = link.querySelector('h3');
                    const description = link.querySelector('p');
                    if (title && description) {
                        link.setAttribute('aria-label', `${title.textContent}: ${description.textContent}`);
                    }
                }
            });

            // Forms
            this.enhanceFormAccessibility();
        },

        enhanceFormAccessibility: function() {
            const forms = document.querySelectorAll('form');
            forms.forEach(form => {
                // Add form labels and descriptions
                const inputs = form.querySelectorAll('input, textarea, select');
                inputs.forEach(input => {
                    if (!input.getAttribute('aria-label') && !input.id) {
                        const placeholder = input.placeholder;
                        if (placeholder) {
                            input.setAttribute('aria-label', placeholder);
                        }
                    }

                    // Add required field indicators
                    if (input.required) {
                        const label = this.getAssociatedLabel(input);
                        if (label && !label.includes('required')) {
                            input.setAttribute('aria-required', 'true');
                        }
                    }
                });
            });
        },

        setupLiveRegions: function() {
            // Create announcement region if it doesn't exist
            if (!document.getElementById('aria-live-region')) {
                const liveRegion = document.createElement('div');
                liveRegion.id = 'aria-live-region';
                liveRegion.setAttribute('aria-live', 'polite');
                liveRegion.setAttribute('aria-atomic', 'true');
                liveRegion.style.cssText = `
                    position: absolute;
                    left: -10000px;
                    width: 1px;
                    height: 1px;
                    overflow: hidden;
                `;
                document.body.appendChild(liveRegion);
            }

            // Create assertive region for urgent announcements
            if (!document.getElementById('aria-assertive-region')) {
                const assertiveRegion = document.createElement('div');
                assertiveRegion.id = 'aria-assertive-region';
                assertiveRegion.setAttribute('aria-live', 'assertive');
                assertiveRegion.setAttribute('aria-atomic', 'true');
                assertiveRegion.style.cssText = `
                    position: absolute;
                    left: -10000px;
                    width: 1px;
                    height: 1px;
                    overflow: hidden;
                `;
                document.body.appendChild(assertiveRegion);
            }
        },

        announceToScreenReader: function(message, urgent = false) {
            if (!message) return;

            const regionId = urgent ? 'aria-assertive-region' : 'aria-live-region';
            const region = document.getElementById(regionId);
            
            if (region) {
                region.textContent = '';
                setTimeout(() => {
                    region.textContent = message;
                }, 100);
            }
        },

        addDescriptiveText: function() {
            // Add descriptions for images without alt text
            const images = document.querySelectorAll('img:not([alt])');
            images.forEach(img => {
                img.alt = 'Decorative image';
            });

            // Add descriptions for icon-only buttons
            const iconButtons = document.querySelectorAll('button:not([aria-label]) i');
            iconButtons.forEach(icon => {
                const button = icon.closest('button');
                if (button && !button.textContent.trim()) {
                    // Try to infer purpose from classes or context
                    const classes = icon.className;
                    if (classes.includes('search')) {
                        button.setAttribute('aria-label', 'Search');
                    } else if (classes.includes('menu') || classes.includes('hamburger')) {
                        button.setAttribute('aria-label', 'Toggle navigation menu');
                    } else if (classes.includes('close')) {
                        button.setAttribute('aria-label', 'Close');
                    }
                }
            });
        },

        // ===== MOTION PREFERENCES =====
        setupMotionPreferences: function() {
            if (this.config.reducedMotion) {
                document.body.classList.add('reduce-motion');
                
                // Disable autoplay for hero slider
                if (window.SchoolWebsite && window.SchoolWebsite.pauseHeroAutoplay) {
                    window.SchoolWebsite.pauseHeroAutoplay();
                }
            }

            // Listen for changes
            const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
            motionQuery.addListener((e) => {
                if (e.matches) {
                    document.body.classList.add('reduce-motion');
                } else {
                    document.body.classList.remove('reduce-motion');
                }
            });
        },

        // ===== CONTRAST PREFERENCES =====
        setupContrastPreferences: function() {
            if (this.config.highContrast) {
                document.body.classList.add('high-contrast');
            }

            // Listen for changes
            const contrastQuery = window.matchMedia('(prefers-contrast: high)');
            contrastQuery.addListener((e) => {
                if (e.matches) {
                    document.body.classList.add('high-contrast');
                } else {
                    document.body.classList.remove('high-contrast');
                }
            });
        },

        // ===== PREFERENCE MONITORING =====
        monitorPreferences: function() {
            // Monitor for changes in user preferences
            const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)');
            darkModeQuery.addListener((e) => {
                this.config.darkMode = e.matches;
                this.announceToScreenReader(
                    e.matches ? 'Switched to dark mode' : 'Switched to light mode'
                );
            });
        },

        // ===== UTILITY METHODS =====
        addKeyboardNavigation: function(container, items) {
            container.addEventListener('keydown', (e) => {
                const currentIndex = Array.from(items).indexOf(document.activeElement);
                let nextIndex;

                switch(e.key) {
                    case 'ArrowRight':
                    case 'ArrowDown':
                        e.preventDefault();
                        nextIndex = (currentIndex + 1) % items.length;
                        items[nextIndex].focus();
                        break;
                    case 'ArrowLeft':
                    case 'ArrowUp':
                        e.preventDefault();
                        nextIndex = (currentIndex - 1 + items.length) % items.length;
                        items[nextIndex].focus();
                        break;
                    case 'Home':
                        e.preventDefault();
                        items[0].focus();
                        break;
                    case 'End':
                        e.preventDefault();
                        items[items.length - 1].focus();
                        break;
                }
            });
        }
    };

    // ===== COLOR CONTRAST CHECKER =====
    const ContrastChecker = {
        // Check color contrast ratios (simplified implementation)
        checkContrast: function(foreground, background) {
            const fgLuminance = this.getLuminance(foreground);
            const bgLuminance = this.getLuminance(background);
            
            const ratio = (Math.max(fgLuminance, bgLuminance) + 0.05) / 
                         (Math.min(fgLuminance, bgLuminance) + 0.05);
            
            return {
                ratio: ratio,
                AA: ratio >= 4.5,
                AAA: ratio >= 7
            };
        },

        getLuminance: function(color) {
            // Simplified luminance calculation
            // In a real implementation, you'd parse RGB values properly
            return 0.5; // Placeholder
        }
    };

    // ===== TEXT RESIZE SUPPORT =====
    const TextResize = {
        init: function() {
            this.checkTextZoom();
            window.addEventListener('resize', () => this.checkTextZoom());
        },

        checkTextZoom: function() {
            // Detect if user has zoomed text
            const testElement = document.createElement('div');
            testElement.style.cssText = `
                position: absolute;
                visibility: hidden;
                height: 1rem;
                font-size: 1rem;
            `;
            document.body.appendChild(testElement);
            
            const actualHeight = testElement.offsetHeight;
            document.body.removeChild(testElement);
            
            // If text is significantly larger, add class for adjustments
            if (actualHeight > 20) {
                document.body.classList.add('large-text');
            } else {
                document.body.classList.remove('large-text');
            }
        }
    };

    // ===== INITIALIZE ACCESSIBILITY =====
    document.addEventListener('DOMContentLoaded', function() {
        AccessibilityManager.init();
        TextResize.init();
        
        console.log('Accessibility features initialized');
    });

    // ===== GLOBAL ACCESSIBILITY API =====
    window.AccessibilityAPI = {
        announce: function(message, urgent = false) {
            AccessibilityManager.announceToScreenReader(message, urgent);
        },
        
        trapFocus: function(container) {
            container.setAttribute('data-focus-trap', 'true');
            AccessibilityManager.setupFocusTraps();
        },
        
        addKeyboardNav: function(container, items) {
            AccessibilityManager.addKeyboardNavigation(container, items);
        }
    };

    // ===== ADDITIONAL STYLES FOR ACCESSIBILITY =====
    const accessibilityStyles = document.createElement('style');
    accessibilityStyles.textContent = `
        /* Keyboard focus styles */
        .keyboard-focus {
            outline: 3px solid var(--secondary-color) !important;
            outline-offset: 2px !important;
            box-shadow: 0 0 0 6px rgba(243, 156, 18, 0.3) !important;
        }

        /* High contrast mode */
        .high-contrast {
            --shadow-light: rgba(0, 0, 0, 0.5);
            --shadow-medium: rgba(0, 0, 0, 0.7);
            --border-color: #000000;
        }

        .high-contrast .btn-outline {
            border-width: 3px !important;
        }

        .high-contrast .nav-link.active::after {
            height: 4px !important;
        }

        /* Reduced motion */
        .reduce-motion * {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
            scroll-behavior: auto !important;
        }

        /* Large text support */
        .large-text .container {
            max-width: 90%;
        }

        .large-text .btn {
            padding: 1rem 2rem;
            font-size: 1.2em;
        }

        /* Screen reader only content */
        .sr-only {
            position: absolute !important;
            width: 1px !important;
            height: 1px !important;
            padding: 0 !important;
            margin: -1px !important;
            overflow: hidden !important;
            clip: rect(0, 0, 0, 0) !important;
            white-space: nowrap !important;
            border: 0 !important;
        }

        /* Enhanced focus for touch devices */
        @media (hover: none) {
            .btn:focus,
            .nav-link:focus,
            input:focus,
            textarea:focus,
            select:focus {
                outline: 3px solid var(--secondary-color);
                outline-offset: 2px;
            }
        }
    `;
    document.head.appendChild(accessibilityStyles);

})();
/**
 * Sunny Valley Elementary School Website
 * Main JavaScript File
 * Includes: Hero slider, navigation, search, accessibility features
 */

document.addEventListener('DOMContentLoaded', function() {
    'use strict';

    // ===== UTILITY FUNCTIONS =====
    const utils = {
        // Debounce function for performance optimization
        debounce: function(func, wait, immediate) {
            let timeout;
            return function executedFunction(...args) {
                const later = () => {
                    timeout = null;
                    if (!immediate) func(...args);
                };
                const callNow = immediate && !timeout;
                clearTimeout(timeout);
                timeout = setTimeout(later, wait);
                if (callNow) func(...args);
            };
        },

        // Check if element is in viewport
        isInViewport: function(element) {
            const rect = element.getBoundingClientRect();
            return (
                rect.top >= 0 &&
                rect.left >= 0 &&
                rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
                rect.right <= (window.innerWidth || document.documentElement.clientWidth)
            );
        },

        // Animate scroll to element
        scrollToElement: function(element, offset = 0) {
            const elementPosition = element.getBoundingClientRect().top;
            const offsetPosition = elementPosition + window.pageYOffset - offset;
            
            window.scrollTo({
                top: offsetPosition,
                behavior: 'smooth'
            });
        }
    };

    // ===== HERO SLIDER =====
    const heroSlider = {
        currentSlide: 0,
        slides: document.querySelectorAll('.hero-slide'),
        indicators: document.querySelectorAll('.indicator'),
        prevBtn: document.querySelector('.hero-prev'),
        nextBtn: document.querySelector('.hero-next'),
        autoplayInterval: null,
        autoplayDelay: 5000,

        init: function() {
            if (this.slides.length === 0) return;

            this.bindEvents();
            this.startAutoplay();
            this.updateAccessibility();
        },

        bindEvents: function() {
            // Previous/Next buttons
            if (this.prevBtn) {
                this.prevBtn.addEventListener('click', () => this.previousSlide());
            }
            if (this.nextBtn) {
                this.nextBtn.addEventListener('click', () => this.nextSlide());
            }

            // Indicators
            this.indicators.forEach((indicator, index) => {
                indicator.addEventListener('click', () => this.goToSlide(index));
            });

            // Keyboard navigation
            document.addEventListener('keydown', (e) => {
                if (e.target.closest('.hero')) {
                    if (e.key === 'ArrowLeft') {
                        e.preventDefault();
                        this.previousSlide();
                    } else if (e.key === 'ArrowRight') {
                        e.preventDefault();
                        this.nextSlide();
                    }
                }
            });

            // Pause on hover
            const heroContainer = document.querySelector('.hero');
            if (heroContainer) {
                heroContainer.addEventListener('mouseenter', () => this.pauseAutoplay());
                heroContainer.addEventListener('mouseleave', () => this.startAutoplay());
            }

            // Pause on focus
            const focusableElements = document.querySelectorAll('.hero button, .hero a');
            focusableElements.forEach(element => {
                element.addEventListener('focus', () => this.pauseAutoplay());
                element.addEventListener('blur', () => this.startAutoplay());
            });
        },

        goToSlide: function(slideIndex) {
            // Remove active class from current slide and indicator
            this.slides[this.currentSlide].classList.remove('active');
            this.indicators[this.currentSlide].classList.remove('active');

            // Update current slide
            this.currentSlide = slideIndex;

            // Add active class to new slide and indicator
            this.slides[this.currentSlide].classList.add('active');
            this.indicators[this.currentSlide].classList.add('active');

            this.updateAccessibility();
        },

        nextSlide: function() {
            const nextIndex = (this.currentSlide + 1) % this.slides.length;
            this.goToSlide(nextIndex);
        },

        previousSlide: function() {
            const prevIndex = (this.currentSlide - 1 + this.slides.length) % this.slides.length;
            this.goToSlide(prevIndex);
        },

        startAutoplay: function() {
            this.pauseAutoplay();
            this.autoplayInterval = setInterval(() => {
                this.nextSlide();
            }, this.autoplayDelay);
        },

        pauseAutoplay: function() {
            if (this.autoplayInterval) {
                clearInterval(this.autoplayInterval);
                this.autoplayInterval = null;
            }
        },

        updateAccessibility: function() {
            // Update aria-hidden for slides
            this.slides.forEach((slide, index) => {
                slide.setAttribute('aria-hidden', index !== this.currentSlide);
            });

            // Update indicator labels
            this.indicators.forEach((indicator, index) => {
                indicator.setAttribute('aria-pressed', index === this.currentSlide);
            });
        }
    };

    // ===== MOBILE NAVIGATION =====
    const mobileNav = {
        toggle: document.querySelector('.nav-toggle'),
        menu: document.querySelector('.nav-menu'),
        isOpen: false,

        init: function() {
            if (!this.toggle || !this.menu) return;

            this.bindEvents();
        },

        bindEvents: function() {
            this.toggle.addEventListener('click', () => this.toggleMenu());

            // Close menu when clicking on a link
            const navLinks = this.menu.querySelectorAll('.nav-link');
            navLinks.forEach(link => {
                link.addEventListener('click', () => this.closeMenu());
            });

            // Close menu when clicking outside
            document.addEventListener('click', (e) => {
                if (this.isOpen && !e.target.closest('.navigation')) {
                    this.closeMenu();
                }
            });

            // Handle escape key
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && this.isOpen) {
                    this.closeMenu();
                }
            });

            // Handle window resize
            window.addEventListener('resize', utils.debounce(() => {
                if (window.innerWidth > 768 && this.isOpen) {
                    this.closeMenu();
                }
            }, 250));
        },

        toggleMenu: function() {
            if (this.isOpen) {
                this.closeMenu();
            } else {
                this.openMenu();
            }
        },

        openMenu: function() {
            this.menu.classList.add('active');
            this.toggle.classList.add('active');
            this.toggle.setAttribute('aria-expanded', 'true');
            this.isOpen = true;

            // Focus first menu item
            const firstLink = this.menu.querySelector('.nav-link');
            if (firstLink) {
                firstLink.focus();
            }

            // Prevent body scroll
            document.body.style.overflow = 'hidden';
        },

        closeMenu: function() {
            this.menu.classList.remove('active');
            this.toggle.classList.remove('active');
            this.toggle.setAttribute('aria-expanded', 'false');
            this.isOpen = false;

            // Restore body scroll
            document.body.style.overflow = '';
        }
    };

    // ===== SEARCH FUNCTIONALITY =====
    const search = {
        form: document.querySelector('.search-form'),
        input: document.querySelector('#site-search'),

        init: function() {
            if (!this.form || !this.input) return;

            this.bindEvents();
        },

        bindEvents: function() {
            this.form.addEventListener('submit', (e) => this.handleSearch(e));
            
            // Real-time search suggestions (placeholder for future implementation)
            this.input.addEventListener('input', utils.debounce((e) => {
                this.handleInputChange(e);
            }, 300));
        },

        handleSearch: function(e) {
            e.preventDefault();
            const query = this.input.value.trim();
            
            if (query.length === 0) {
                return;
            }

            // For now, we'll just focus on the content
            // In a real implementation, this would connect to a search backend
            this.performSearch(query);
        },

        handleInputChange: function(e) {
            const query = e.target.value.trim();
            
            if (query.length < 2) {
                this.clearSuggestions();
                return;
            }

            // Placeholder for search suggestions
            // this.showSuggestions(query);
        },

        performSearch: function(query) {
            // Simple client-side search through visible text
            const searchResults = this.findInContent(query);
            
            if (searchResults.length > 0) {
                // Scroll to first result
                utils.scrollToElement(searchResults[0], 100);
                this.highlightResults(searchResults, query);
            } else {
                alert(`No results found for "${query}"`);
            }
        },

        findInContent: function(query) {
            const results = [];
            const content = document.querySelectorAll('main h1, main h2, main h3, main p, main li');
            
            content.forEach(element => {
                if (element.textContent.toLowerCase().includes(query.toLowerCase())) {
                    results.push(element);
                }
            });

            return results;
        },

        highlightResults: function(results, query) {
            // Remove previous highlights
            this.removeHighlights();

            results.forEach(element => {
                element.classList.add('search-highlight');
            });

            // Remove highlights after 3 seconds
            setTimeout(() => {
                this.removeHighlights();
            }, 3000);
        },

        removeHighlights: function() {
            const highlighted = document.querySelectorAll('.search-highlight');
            highlighted.forEach(element => {
                element.classList.remove('search-highlight');
            });
        },

        clearSuggestions: function() {
            // Placeholder for clearing search suggestions
        }
    };

    // ===== LANGUAGE SELECTOR =====
    const languageSelector = {
        toggle: document.querySelector('.lang-toggle'),
        dropdown: document.querySelector('.lang-dropdown'),

        init: function() {
            if (!this.toggle || !this.dropdown) return;

            this.bindEvents();
        },

        bindEvents: function() {
            // Handle language selection
            const langLinks = this.dropdown.querySelectorAll('[data-lang]');
            langLinks.forEach(link => {
                link.addEventListener('click', (e) => {
                    e.preventDefault();
                    this.changeLanguage(e.target.dataset.lang);
                });
            });

            // Handle keyboard navigation
            this.toggle.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    this.dropdown.classList.toggle('active');
                }
            });
        },

        changeLanguage: function(langCode) {
            // Update toggle display
            const langText = langCode === 'es' ? 'ES' : 'EN';
            this.toggle.querySelector('span').textContent = langText;

            // Store preference
            localStorage.setItem('preferred-language', langCode);

            // In a real implementation, this would trigger content translation
            console.log(`Language changed to: ${langCode}`);
            
            // For demonstration, show a message
            this.showLanguageMessage(langCode);
        },

        showLanguageMessage: function(langCode) {
            const messages = {
                'en': 'Language changed to English',
                'es': 'Idioma cambiado a Español'
            };

            const message = messages[langCode] || messages['en'];
            
            // Create temporary notification
            const notification = document.createElement('div');
            notification.textContent = message;
            notification.style.cssText = `
                position: fixed;
                top: 20px;
                right: 20px;
                background: var(--success-color);
                color: white;
                padding: 1rem;
                border-radius: var(--radius-md);
                z-index: var(--z-tooltip);
                transition: opacity var(--transition-base);
            `;
            
            document.body.appendChild(notification);

            setTimeout(() => {
                notification.style.opacity = '0';
                setTimeout(() => {
                    document.body.removeChild(notification);
                }, 300);
            }, 2000);
        }
    };

    // ===== EMERGENCY ALERT =====
    const emergencyAlert = {
        banner: document.getElementById('emergency-alert'),
        closeBtn: null,

        init: function() {
            if (!this.banner) return;

            this.closeBtn = this.banner.querySelector('.alert-close');
            this.bindEvents();
            this.checkForAlerts();
        },

        bindEvents: function() {
            if (this.closeBtn) {
                this.closeBtn.addEventListener('click', () => this.closeAlert());
            }
        },

        showAlert: function(message, type = 'warning') {
            const alertText = this.banner.querySelector('.alert-text');
            if (alertText) {
                alertText.textContent = message;
            }

            // Update styling based on type
            this.banner.className = `emergency-alert emergency-alert--${type}`;
            this.banner.style.display = 'block';

            // Focus management for accessibility
            this.banner.focus();
        },

        closeAlert: function() {
            this.banner.style.display = 'none';
            localStorage.setItem('alert-dismissed', Date.now());
        },

        checkForAlerts: function() {
            // Check for stored alerts or fetch from server
            // This is a placeholder for real alert system
            
            // Example: Show weather-related closure
            // this.showAlert('School closed today due to severe weather conditions.', 'error');
        }
    };

    // ===== SMOOTH SCROLLING =====
    const smoothScrolling = {
        init: function() {
            this.bindEvents();
        },

        bindEvents: function() {
            // Handle anchor links
            document.addEventListener('click', (e) => {
                const link = e.target.closest('a[href^="#"]');
                if (!link) return;

                const href = link.getAttribute('href');
                if (href === '#') return;

                e.preventDefault();
                
                const target = document.querySelector(href);
                if (target) {
                    const offset = this.calculateOffset();
                    utils.scrollToElement(target, offset);
                }
            });
        },

        calculateOffset: function() {
            const header = document.querySelector('.header');
            const nav = document.querySelector('.navigation');
            
            let offset = 0;
            if (header) offset += header.offsetHeight;
            if (nav) offset += nav.offsetHeight;
            
            return offset + 20; // Add some padding
        }
    };

    // ===== INTERSECTION OBSERVER (Animations) =====
    const animations = {
        observer: null,

        init: function() {
            if (!('IntersectionObserver' in window)) return;

            this.observer = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('animate-in');
                        this.observer.unobserve(entry.target);
                    }
                });
            }, {
                rootMargin: '0px 0px -100px 0px',
                threshold: 0.1
            });

            this.observeElements();
        },

        observeElements: function() {
            const elements = document.querySelectorAll('.news-card, .event-item, .quick-link-card, .value-item');
            elements.forEach(element => {
                element.classList.add('animate-ready');
                this.observer.observe(element);
            });
        }
    };

    // ===== FORM ENHANCEMENTS =====
    const formEnhancements = {
        init: function() {
            this.enhanceInputs();
            this.addValidation();
        },

        enhanceInputs: function() {
            const inputs = document.querySelectorAll('input, textarea, select');
            inputs.forEach(input => {
                // Add floating label effect
                if (input.placeholder) {
                    input.addEventListener('focus', this.handleInputFocus);
                    input.addEventListener('blur', this.handleInputBlur);
                }
            });
        },

        handleInputFocus: function(e) {
            e.target.parentElement.classList.add('input-focused');
        },

        handleInputBlur: function(e) {
            if (!e.target.value) {
                e.target.parentElement.classList.remove('input-focused');
            }
        },

        addValidation: function() {
            const forms = document.querySelectorAll('form');
            forms.forEach(form => {
                form.addEventListener('submit', this.handleFormSubmit);
            });
        },

        handleFormSubmit: function(e) {
            const form = e.target;
            const requiredFields = form.querySelectorAll('[required]');
            let isValid = true;

            requiredFields.forEach(field => {
                if (!field.value.trim()) {
                    isValid = false;
                    field.classList.add('error');
                    // Show error message
                    const errorMsg = field.parentElement.querySelector('.error-message');
                    if (errorMsg) {
                        errorMsg.style.display = 'block';
                    }
                } else {
                    field.classList.remove('error');
                    const errorMsg = field.parentElement.querySelector('.error-message');
                    if (errorMsg) {
                        errorMsg.style.display = 'none';
                    }
                }
            });

            if (!isValid) {
                e.preventDefault();
            }
        }
    };

    // ===== PERFORMANCE OPTIMIZATIONS =====
    const performance = {
        init: function() {
            this.lazyLoadImages();
            this.preloadCriticalResources();
        },

        lazyLoadImages: function() {
            if ('IntersectionObserver' in window) {
                const imageObserver = new IntersectionObserver((entries, observer) => {
                    entries.forEach(entry => {
                        if (entry.isIntersecting) {
                            const img = entry.target;
                            if (img.dataset.src) {
                                img.src = img.dataset.src;
                                img.removeAttribute('data-src');
                            }
                            imageObserver.unobserve(img);
                        }
                    });
                });

                const images = document.querySelectorAll('img[data-src]');
                images.forEach(img => imageObserver.observe(img));
            }
        },

        preloadCriticalResources: function() {
            // Preload hero images
            const heroImages = document.querySelectorAll('.hero-slide img');
            heroImages.forEach(img => {
                if (img.src) {
                    const link = document.createElement('link');
                    link.rel = 'preload';
                    link.as = 'image';
                    link.href = img.src;
                    document.head.appendChild(link);
                }
            });
        }
    };

    // ===== INITIALIZATION =====
    const app = {
        init: function() {
            // Initialize all modules
            heroSlider.init();
            mobileNav.init();
            search.init();
            languageSelector.init();
            emergencyAlert.init();
            smoothScrolling.init();
            animations.init();
            formEnhancements.init();
            performance.init();

            // Add loaded class to body
            document.body.classList.add('js-loaded');

            console.log('Sunny Valley Elementary website initialized successfully');
        }
    };

    // Start the application
    app.init();

    // ===== ADDITIONAL CSS FOR ANIMATIONS =====
    const style = document.createElement('style');
    style.textContent = `
        .animate-ready {
            opacity: 0;
            transform: translateY(30px);
            transition: opacity 0.6s ease, transform 0.6s ease;
        }
        
        .animate-in {
            opacity: 1;
            transform: translateY(0);
        }
        
        .search-highlight {
            background-color: var(--warning-color) !important;
            color: white !important;
            padding: 2px 4px;
            border-radius: 3px;
            transition: all 0.3s ease;
        }
        
        .input-focused label {
            transform: translateY(-20px) scale(0.8);
            color: var(--primary-color);
        }
        
        .error {
            border-color: var(--error-color) !important;
            box-shadow: 0 0 0 2px rgba(231, 76, 60, 0.2) !important;
        }
        
        .error-message {
            color: var(--error-color);
            font-size: var(--font-size-sm);
            margin-top: var(--spacing-xs);
            display: none;
        }
        
        .js-loaded .animate-ready {
            transition-delay: 0.1s;
        }
    `;
    document.head.appendChild(style);
});

// ===== UTILITY FUNCTIONS FOR EXTERNAL USE =====
window.SchoolWebsite = {
    // Expose emergency alert functionality for admin use
    showEmergencyAlert: function(message, type = 'warning') {
        const banner = document.getElementById('emergency-alert');
        if (banner) {
            const alertText = banner.querySelector('.alert-text');
            if (alertText) {
                alertText.textContent = message;
            }
            banner.className = `emergency-alert emergency-alert--${type}`;
            banner.style.display = 'block';
        }
    },

    // Scroll to specific section
    scrollToSection: function(sectionId) {
        const element = document.getElementById(sectionId);
        if (element) {
            const offset = 100;
            element.scrollIntoView({ behavior: 'smooth' });
        }
    },

    // Update hero slide content (for CMS integration)
    updateHeroSlide: function(slideIndex, title, subtitle, image) {
        const slide = document.querySelectorAll('.hero-slide')[slideIndex];
        if (slide) {
            const titleElement = slide.querySelector('.hero-title');
            const subtitleElement = slide.querySelector('.hero-subtitle');
            const imageElement = slide.querySelector('.hero-image');
            
            if (titleElement) titleElement.textContent = title;
            if (subtitleElement) subtitleElement.textContent = subtitle;
            if (imageElement && image) imageElement.src = image;
        }
    }
};
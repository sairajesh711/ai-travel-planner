// Scroll-triggered reveal system - Atlas Draft
// Intersection Observer-based reveal animations

export interface RevealOptions {
  threshold?: number;
  rootMargin?: string;
  delay?: number;
  duration?: number;
  direction?: 'up' | 'down' | 'left' | 'right' | 'scale';
  once?: boolean;
  stagger?: boolean;
  staggerDelay?: number;
}

const defaultOptions: RevealOptions = {
  threshold: 0.1,
  rootMargin: '0px 0px -50px 0px',
  delay: 0,
  duration: 600,
  direction: 'up',
  once: true,
  stagger: false,
  staggerDelay: 100
};

// Global intersection observer instance
let observer: IntersectionObserver | null = null;
let observedElements = new Map<Element, RevealOptions>();
let staggerIndex = 0;

function getObserver(): IntersectionObserver {
  if (!observer) {
    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const element = entry.target as HTMLElement;
          const options = observedElements.get(element) || defaultOptions;
          
          if (entry.isIntersecting) {
            revealElement(element, options);
            
            if (options.once) {
              observer?.unobserve(element);
              observedElements.delete(element);
            }
          } else if (!options.once) {
            hideElement(element, options);
          }
        });
      },
      {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
      }
    );
  }
  return observer;
}

function revealElement(element: HTMLElement, options: RevealOptions) {
  const delay = options.stagger 
    ? options.delay! + (staggerIndex * options.staggerDelay!)
    : options.delay!;
    
  setTimeout(() => {
    element.classList.add('revealed');
    
    // Dispatch custom event for additional logic
    element.dispatchEvent(new CustomEvent('reveal', {
      detail: { direction: options.direction, delay }
    }));
  }, delay);
  
  if (options.stagger) {
    staggerIndex++;
  }
}

function hideElement(element: HTMLElement, options: RevealOptions) {
  element.classList.remove('revealed');
  
  element.dispatchEvent(new CustomEvent('hide', {
    detail: { direction: options.direction }
  }));
}

function setupElement(element: HTMLElement, options: RevealOptions) {
  // Add base classes based on direction
  switch (options.direction) {
    case 'up':
      element.classList.add('scroll-reveal');
      break;
    case 'down':
      element.classList.add('scroll-reveal-down');
      break;
    case 'left':
      element.classList.add('scroll-reveal-left');
      break;
    case 'right':
      element.classList.add('scroll-reveal-right');
      break;
    case 'scale':
      element.classList.add('scroll-reveal-scale');
      break;
  }
  
  // Set custom properties for duration if different from default
  if (options.duration !== defaultOptions.duration) {
    element.style.setProperty('--reveal-duration', `${options.duration}ms`);
  }
  
  // Add stagger class if needed
  if (options.stagger) {
    element.classList.add('stagger-item');
  }
}

function cleanupElement(element: HTMLElement, options: RevealOptions) {
  // Remove all reveal classes
  const classes = [
    'scroll-reveal',
    'scroll-reveal-down', 
    'scroll-reveal-left',
    'scroll-reveal-right',
    'scroll-reveal-scale',
    'revealed',
    'stagger-item'
  ];
  
  element.classList.remove(...classes);
  
  // Remove custom properties
  element.style.removeProperty('--reveal-duration');
}

// Main Svelte action
export function reveal(element: HTMLElement, options: RevealOptions = {}) {
  const mergedOptions = { ...defaultOptions, ...options };
  
  // Setup element styles and classes
  setupElement(element, mergedOptions);
  
  // Store options for observer callback
  observedElements.set(element, mergedOptions);
  
  // Start observing
  const obs = getObserver();
  obs.observe(element);
  
  return {
    update(newOptions: RevealOptions) {
      const updatedOptions = { ...defaultOptions, ...newOptions };
      observedElements.set(element, updatedOptions);
      
      // Re-setup element if direction changed
      if (newOptions.direction !== options.direction) {
        cleanupElement(element, mergedOptions);
        setupElement(element, updatedOptions);
      }
    },
    
    destroy() {
      observer?.unobserve(element);
      observedElements.delete(element);
      cleanupElement(element, mergedOptions);
      
      // Clean up observer if no elements left
      if (observedElements.size === 0) {
        observer?.disconnect();
        observer = null;
        staggerIndex = 0;
      }
    }
  };
}

// Utility function to reveal all elements at once (for immediate loading)
export function revealAll() {
  observedElements.forEach((options, element) => {
    revealElement(element as HTMLElement, options);
  });
}

// Utility function to reset stagger index
export function resetStagger() {
  staggerIndex = 0;
}

// Batch reveal for performance
export function batchReveal(elements: HTMLElement[], options: RevealOptions = {}) {
  const mergedOptions = { ...defaultOptions, ...options, stagger: true };
  
  elements.forEach((element, index) => {
    const elementOptions = {
      ...mergedOptions,
      delay: mergedOptions.delay! + (index * mergedOptions.staggerDelay!)
    };
    
    setupElement(element, elementOptions);
    observedElements.set(element, elementOptions);
    getObserver().observe(element);
  });
}

// Presets for common use cases
export const revealPresets = {
  // Cards in a grid
  cards: {
    threshold: 0.2,
    direction: 'up' as const,
    stagger: true,
    staggerDelay: 150
  },
  
  // Timeline items
  timeline: {
    threshold: 0.15,
    direction: 'left' as const,
    stagger: true,
    staggerDelay: 200
  },
  
  // Hero elements
  hero: {
    threshold: 0.1,
    direction: 'up' as const,
    delay: 200,
    duration: 800
  },
  
  // Form sections
  forms: {
    threshold: 0.3,
    direction: 'up' as const,
    stagger: true,
    staggerDelay: 100
  },
  
  // Gallery items
  gallery: {
    threshold: 0.1,
    direction: 'scale' as const,
    stagger: true,
    staggerDelay: 80
  },
  
  // Text content
  text: {
    threshold: 0.8,
    direction: 'up' as const,
    duration: 400
  }
};

// Type exports for use in components
// RevealOptions is already exported as an interface above
export type RevealDirection = 'up' | 'down' | 'left' | 'right' | 'scale';
export type RevealPreset = keyof typeof revealPresets;
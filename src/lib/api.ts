// src/lib/api.ts
import type { ItineraryRequest, ItineraryResponse, HybridJobResponse, HybridJobStatus, SkeletonPreview, QualityAssessment } from './types';

// === STREAMING API TYPES ===

export interface StreamingState {
	stage: 'analyzing' | 'skeleton_ready' | 'generating' | 'complete' | 'error';
	message: string;
	progress: number;
	skeleton?: SkeletonPreview;
	quality?: QualityAssessment;
	itinerary?: ItineraryResponse;
	error?: string;
	canRetry?: boolean;
}

export interface StreamingCallbacks {
	onUpdate: (state: StreamingState) => void;
	onComplete: (itinerary: ItineraryResponse) => void;
	onError: (error: string, skeleton?: SkeletonPreview) => void;
}
import { sanitizeUserInput, apiRateLimiter } from './utils/security';
import { API_CONFIG, testApiEndpoint, getAllApiEndpoints } from './config';

export type JobStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'error';
export type JobState = 'queued' | 'running' | 'done' | 'error';

type JobEnvelope = {
	job_id?: string;
	id?: string;
	status?: string;
	state?: string;
	job_status?: string;
	result?: ItineraryResponse;
	data?: ItineraryResponse;
	itinerary?: ItineraryResponse;
	error?: unknown;
};

// Ensure no trailing slash to prevent double slash in URLs
const API_BASE = API_CONFIG.baseUrl.replace(/\/+$/, '');

/**
 * Create job with multiple fallback strategies to handle various CORS scenarios
 */
async function createJobWithRetry(url: string, payload: any, signal?: AbortSignal): Promise<Response> {
	const strategies = [
		// Strategy 1: Clean, minimal request
		() => fetch(url, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'Accept': 'application/json'
			},
			body: JSON.stringify(payload),
			mode: 'cors',
			credentials: 'omit',
			cache: 'no-store',
			signal
		}),
		
		// Strategy 2: Explicit Request object
		() => {
			const request = new Request(url, {
				method: 'POST',
				headers: new Headers({
					'Content-Type': 'application/json',
					'Accept': 'application/json'
				}),
				body: JSON.stringify(payload),
				mode: 'cors',
				credentials: 'omit',
				cache: 'no-cache'
			});
			return fetch(request);
		},
		
		// Strategy 3: Bare minimum
		() => fetch(url, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(payload)
		})
	];
	
	let lastError: Error | null = null;
	
	for (let i = 0; i < strategies.length; i++) {
		try {
			console.log(`🚀 Trying request strategy ${i + 1}/${strategies.length}`);
			const response = await strategies[i]();
			
			if (response.ok || response.status < 500) {
				console.log(`✅ Strategy ${i + 1} succeeded:`, response.status);
				return response;
			}
			
			console.warn(`⚠️ Strategy ${i + 1} returned ${response.status}`);
			lastError = new Error(`HTTP ${response.status}: ${response.statusText}`);
			
		} catch (error) {
			lastError = error instanceof Error ? error : new Error(String(error));
			console.warn(`🚨 Strategy ${i + 1} failed:`, lastError.message);
			
			// Don't retry if request was aborted
			if (lastError.name === 'AbortError') {
				throw lastError;
			}
		}
		
		// Small delay between attempts
		if (i < strategies.length - 1) {
			await new Promise(resolve => setTimeout(resolve, 200));
		}
	}
	
	// All strategies failed
	throw lastError || new Error('All request strategies failed');
}

/**
 * Validate API URL to prevent SSRF attacks
 */
function validateApiUrl(url: string): string {
	try {
		const parsedUrl = new URL(url.replace(/\/$/, ''));

		// Only allow HTTP/HTTPS
		if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
			throw new Error(`Invalid protocol: ${parsedUrl.protocol}. Only HTTP and HTTPS are allowed.`);
		}

		// Warn about localhost in production (but don't block it for testing)
		if (
			!import.meta.env.DEV &&
			typeof window !== 'undefined' &&
			window.location.hostname !== 'localhost'
		) {
			const hostname = parsedUrl.hostname.toLowerCase();
			const localhostHosts = ['127.0.0.1', '::1', '0.0.0.0', 'localhost'];
			if (localhostHosts.some((blocked) => hostname.includes(blocked))) {
				console.warn(
					'⚠️ Localhost API detected in production environment. This may cause connectivity issues.'
				);
			}
		}

		// Remove trailing slash to prevent double slashes when constructing endpoints
		return parsedUrl.toString().replace(/\/$/, '');
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : 'Unknown error';
		throw new Error(`Invalid API base URL "${url}": ${errorMessage}`);
	}
}

/**
 * Enhanced sanitize itinerary request payload with comprehensive validation
 */
function sanitizeItineraryRequest(payload: ItineraryRequest): ItineraryRequest {
	// Deep validation to prevent injection attacks
	const sanitized = {
		...payload,
		destination: sanitizeUserInput(payload.destination, 100),
		interests: payload.interests?.map((interest) => sanitizeUserInput(interest, 50)) || [],
		home_currency: payload.home_currency ? sanitizeUserInput(payload.home_currency, 5) : undefined,
		// Validate numeric inputs with strict bounds
		travelers_count: Math.max(1, Math.min(12, Number(payload.travelers_count) || 1)),
		duration_days: payload.duration_days
			? Math.max(1, Math.min(30, Number(payload.duration_days)))
			: undefined,
		max_daily_budget: payload.max_daily_budget
			? Math.max(0, Math.min(100000, Number(payload.max_daily_budget))) // Cap at 100k
			: undefined
	};

	// Security: Remove any unexpected properties
	const allowedKeys = [
		'destination', 'interests', 'home_currency', 'travelers_count', 
		'duration_days', 'max_daily_budget', 'start_date', 'end_date',
		'budget_level', 'pace', 'language', 'preferred_transport',
		'arrival_city', 'departure_city'
	];
	
	Object.keys(sanitized).forEach(key => {
		if (!allowedKeys.includes(key)) {
			console.warn(`🚨 Removing unexpected property: ${key}`);
			delete (sanitized as any)[key];
		}
	});

	return sanitized;
}

function normalizeStatus(s?: string): JobStatus {
	const status = (s ?? '').toLowerCase();
	if (
		status === 'done' ||
		status === 'success' ||
		status === 'completed' ||
		status === 'complete' ||
		status === 'succeeded'
	)
		return 'succeeded';
	if (status === 'failed' || status === 'error') return 'failed';
	if (status === 'queued' || status === 'pending') return 'queued';
	if (status === 'running' || status === 'processing' || status === 'in_progress') return 'running';
	return 'running';
}

function pickResult(job: JobEnvelope): ItineraryResponse | undefined {
	return job.result ?? job.data ?? job.itinerary;
}

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label = 'request'): Promise<T> {
	return new Promise<T>((resolve, reject) => {
		const timeout = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
		promise
			.then((value) => {
				clearTimeout(timeout);
				resolve(value);
			})
			.catch((error) => {
				clearTimeout(timeout);
				reject(error);
			});
	});
}

/**
 * Generate a secure request fingerprint for additional protection
 */
function generateRequestFingerprint(): string {
	const timestamp = Date.now();
	const random = Math.random().toString(36).substring(2);
	const userAgent = navigator.userAgent.slice(0, 50); // Truncate for security
	return btoa(`${timestamp}-${random}-${userAgent}`).substring(0, 32);
}

/**
 * Enhanced fetch with retry logic and security features
 */
async function fetchWithRetry(
	url: string,
	options: RequestInit,
	retries = 3,
	delay = 1000
): Promise<Response> {
	let lastError: Error;

	for (let attempt = 1; attempt <= retries; attempt++) {
		try {
			// Use minimal headers to avoid CORS issues
			const secureHeaders = {
				...API_CONFIG.headers,
				...options.headers
				// Removed Content-Language fingerprinting to avoid CORS complications
			};

			const response = await fetch(url, {
				...options,
				headers: secureHeaders,
				// Additional security options
				credentials: 'omit', // Prevent credential leakage
				mode: 'cors',
				cache: 'no-cache' // Prevent caching of sensitive requests
			});

			// Security check: verify response headers
			if (response.ok) {
				const contentType = response.headers.get('content-type');
				if (contentType && !contentType.includes('application/json')) {
					console.warn('⚠️ Unexpected content type:', contentType);
				}
			}

			// Don't retry on client errors (4xx) except 408, 429
			if (response.status >= 400 && response.status < 500) {
				if (response.status === 408 || response.status === 429) {
					// Request timeout or rate limited - retry with backoff
					if (attempt === retries) return response;
					await sleep(delay * attempt * 2); // Exponential backoff
					continue;
				}
				// Other 4xx errors - don't retry
				return response;
			}

			// Success or 5xx server error
			return response;
		} catch (error) {
			lastError = error instanceof Error ? error : new Error(String(error));
			
			// Don't retry on abort signal
			if (lastError.name === 'AbortError') {
				throw lastError;
			}

			// Enhanced CORS error handling with solution suggestions
			if (lastError.message.includes('CORS') || lastError.message.includes('preflight')) {
				const origin = typeof window !== 'undefined' ? window.location.origin : 'unknown';
				throw new Error(
					`CORS error from ${origin} to ${url}: ${lastError.message}. ` +
					`Ensure backend allows origin: ${origin} and headers: ${Object.keys(API_CONFIG.headers).join(', ')}`
				);
			}

			// Network security check
			if (lastError.message.includes('net::ERR_CERT') || lastError.message.includes('certificate')) {
				throw new Error(`SSL/TLS certificate error: ${lastError.message}. Check backend SSL configuration.`);
			}

			if (attempt === retries) {
				throw new Error(`Secure request failed after ${retries} attempts: ${lastError.message}`);
			}

			console.warn(`🔄 Secure fetch attempt ${attempt} failed, retrying in ${delay * attempt}ms:`, lastError.message);
			await sleep(delay * attempt);
		}
	}

	throw lastError!;
}

function mapStatusToUI(status: string): JobState {
	const normalized = normalizeStatus(status);
	if (normalized === 'succeeded') return 'done';
	if (normalized === 'failed' || normalized === 'error') return 'error';
	if (normalized === 'running') return 'running';
	return 'queued';
}

/**
 * Generate a session ID for rate limiting based on browser fingerprint
 */
function generateSessionId(): string {
	if (typeof window === 'undefined') return 'server-session';
	
	// Create a semi-unique identifier for rate limiting
	const fingerprint = [
		window.screen.width,
		window.screen.height,
		navigator.language,
		new Date().toDateString() // Reset daily
	].join('-');
	
	return btoa(fingerprint).substring(0, 16);
}

export async function postItinerary(
	payload: ItineraryRequest,
	onStatus?: (state: JobState) => void,
	signal?: AbortSignal
): Promise<ItineraryResponse> {
	// Enhanced rate limiting with browser fingerprinting
	const sessionId = generateSessionId();
	if (!apiRateLimiter.isAllowed(sessionId)) {
		throw new Error('🛡️ Rate limit exceeded. Please wait before trying again.');
	}

	// Comprehensive input sanitization
	const sanitizedPayload = sanitizeItineraryRequest(payload);
	
	// Security validation
	if (!sanitizedPayload.destination?.trim()) {
		throw new Error('🚨 Invalid destination provided');
	}

	console.log('🔒 Sending secure request with sanitized payload');
	onStatus?.('queued');

	// Create job with comprehensive CORS handling
	console.log('🔍 API Debug - Making request to:', API_BASE);
	console.log('🔍 Origin:', typeof window !== 'undefined' ? window.location.origin : 'server');
	console.log('🔍 User Agent:', typeof navigator !== 'undefined' ? navigator.userAgent.substring(0, 100) : 'N/A');
	
	const createResponse = await withTimeout(
		createJobWithRetry(`${API_BASE}/jobs/itinerary`, sanitizedPayload, signal),
		15000,
		'create itinerary job'
	);

	if (!createResponse.ok) {
		const text = await createResponse.text().catch(() => '');
		throw new Error(`Job create failed (${createResponse.status}): ${text}`);
	}

	const createJson = (await createResponse.json()) as JobEnvelope;
	const jobId = createJson.job_id || createJson.id;
	if (!jobId) throw new Error('Job create succeeded but no job_id was returned');

	return waitForJob(jobId, onStatus, signal);
}

async function waitForJob(
	jobId: string,
	onStatus?: (state: JobState) => void,
	signal?: AbortSignal
): Promise<ItineraryResponse> {
	const startTime = Date.now();
	const MAX_WAIT_MS = 5 * 60 * 1000; // 5 minutes for AI processing
	let intervalMs = 1000; // Start with 1 second
	let lastEmittedState: JobState = 'queued';

	while (true) {
		if (signal?.aborted) throw new Error('Request was aborted');

		if (Date.now() - startTime > MAX_WAIT_MS) {
			onStatus?.('error');
			throw new Error('Job timed out after 5 minutes');
		}

		const pollResponse = await withTimeout(
			fetch(`${API_BASE}/jobs/${jobId}?_t=${Date.now()}`, {
				method: 'GET',
				headers: {
					'Accept': 'application/json'
				},
				mode: 'cors',
				credentials: 'omit',
				cache: 'no-store',
				signal
			}),
			12000,
			'poll job status'
		);

		if (!pollResponse.ok) {
			const text = await pollResponse.text().catch(() => '');
			onStatus?.('error');
			throw new Error(`Job poll failed (${pollResponse.status}): ${text}`);
		}

		const job = (await pollResponse.json()) as JobEnvelope;
		const backendStatus = job.status || job.state || job.job_status || 'running';
		const uiState = mapStatusToUI(backendStatus);

		// Only emit state changes to avoid unnecessary UI updates
		if (uiState !== lastEmittedState) {
			lastEmittedState = uiState;
			onStatus?.(uiState);
		}

		if (uiState === 'done') {
			const result = pickResult(job);
			if (!result) {
				onStatus?.('error');
				throw new Error('Job completed but no result was found');
			}
			return result;
		}

		if (uiState === 'error') {
			const errorMessage = typeof job.error === 'string' ? job.error : 'Job failed';
			onStatus?.('error');
			throw new Error(errorMessage);
		}

		await sleep(intervalMs);

		// Adaptive polling: start fast, then back off gradually
		// 1s -> 1.5s -> 2s -> 2.5s -> max 3s
		if (intervalMs < 3000) {
			intervalMs = Math.min(intervalMs + 500, 3000);
		}
	}
}

// === STREAMING GENERATION API ===

/**
 * Generate itinerary with Server-Sent Events streaming
 * Single-button auto-flow: skeleton appears quickly → progress → full itinerary
 */
export async function generateItineraryStream(
	payload: ItineraryRequest,
	callbacks: StreamingCallbacks,
	signal?: AbortSignal
): Promise<void> {
	// Enhanced rate limiting with browser fingerprinting
	const sessionId = generateSessionId();
	if (!apiRateLimiter.isAllowed(sessionId)) {
		throw new Error('🛡️ Rate limit exceeded. Please wait before trying again.');
	}

	// Comprehensive input sanitization
	const sanitizedPayload = sanitizeSkeletonRequest(payload);
	
	// Security validation
	if (!sanitizedPayload.destination?.trim()) {
		throw new Error('🚨 Invalid destination provided');
	}

	console.log('🚀 Starting streaming itinerary generation');
	
	// Initial progress state
	callbacks.onUpdate({
		stage: 'analyzing',
		message: 'Analyzing your destination...',
		progress: 0
	});

	// Use fetch with streaming response (since EventSource doesn't support POST)
	try {
		const response = await fetch(`${API_BASE}/generate_itinerary_stream`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'Accept': 'text/event-stream',
				'X-Atlas-Api-Version': 'v2-stream',
				...API_CONFIG.headers
			},
			body: JSON.stringify(sanitizedPayload),
			signal
		});

		if (!response.ok) {
			const text = await response.text().catch(() => '');
			throw new Error(`Stream failed (${response.status}): ${text}`);
		}

		const reader = response.body?.getReader();
		if (!reader) {
			throw new Error('No response stream available');
		}

		const decoder = new TextDecoder();
		let buffer = '';
		let skeleton: SkeletonPreview | undefined;

		try {
			while (true) {
				const { done, value } = await reader.read();
				
				if (done) break;
				
				buffer += decoder.decode(value, { stream: true });
				const lines = buffer.split('\n');
				buffer = lines.pop() || '';

				for (const line of lines) {
					if (!line.trim()) continue;
					
					// Parse SSE format: "event: type" and "data: json"
					if (line.startsWith('event: ')) {
						const eventType = line.substring(7);
						continue;
					}
					
					if (line.startsWith('data: ')) {
						try {
							const data = JSON.parse(line.substring(6));
							// Determine event type from the previous line or data content
							const eventType = data.stage || 'progress';
							
							await handleStreamEvent({
								type: eventType === 'planning' ? 'progress' : 
								      eventType === 'generating' ? 'progress_update' : 
								      data.architecture ? 'skeleton' : 
								      data.itinerary ? 'complete' : 'progress',
								...data
							}, callbacks, skeleton);
							
							// Store skeleton when received
							if (data.architecture) {
								skeleton = data;
							}
						} catch (parseError) {
							console.warn('Failed to parse stream event:', line, parseError);
						}
					}
				}
			}
		} finally {
			reader.releaseLock();
		}

	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : 'Generation failed';
		callbacks.onError(errorMessage, skeleton);
		throw error;
	}
}

/**
 * Handle individual stream events with user-focused updates
 */
async function handleStreamEvent(
	data: any, 
	callbacks: StreamingCallbacks, 
	currentSkeleton?: SkeletonPreview
) {
	switch (data.type) {
		case 'progress':
			callbacks.onUpdate({
				stage: 'analyzing',
				message: data.message || 'Processing your trip...',
				progress: Math.max(0, Math.min(100, data.progress || 0)),
				skeleton: currentSkeleton
			});
			break;

		case 'skeleton':
			const skeleton = {
				architecture: data.architecture,
				timeline: data.timeline,
				unique_bases: data.unique_bases
			};
			const quality = data.quality;
			
			// Focus on user value: speed and quality, not technical details
			const isHighQuality = quality?.score >= 85;
			const isOptimized = data.tokens_saved || data.generation_method === 'deterministic';
			const message = isOptimized && isHighQuality
				? 'Great trip structure found! Adding detailed activities...'
				: isHighQuality 
				? 'Excellent structure ready! Crafting your adventure details...'
				: 'Trip structure complete! Adding detailed activities...';
			
			callbacks.onUpdate({
				stage: 'skeleton_ready',
				message,
				progress: isOptimized ? 15 : 10, // Slightly faster progress for optimized routes
				skeleton,
				quality
			});
			break;

		case 'progress_update':
			callbacks.onUpdate({
				stage: 'generating',
				message: data.message || 'Building your perfect itinerary...',
				progress: Math.max(15, Math.min(95, data.progress || 50)),
				skeleton: currentSkeleton
			});
			break;

		case 'complete':
			const itinerary = data.itinerary;
			callbacks.onUpdate({
				stage: 'complete',
				message: 'Your adventure is ready!',
				progress: 100,
				itinerary
			});
			callbacks.onComplete(itinerary);
			break;

		case 'error':
			const errorMessage = data.message || 'Generation failed. Please try again.';
			callbacks.onUpdate({
				stage: 'error',
				message: errorMessage,
				progress: 0,
				error: errorMessage,
				canRetry: true,
				skeleton: currentSkeleton
			});
			callbacks.onError(errorMessage, currentSkeleton);
			break;

		default:
			console.log('Unknown stream event type:', data.type);
	}
}

// === LEGACY SKELETON PREVIEW API ===

/**
 * Enhanced sanitize for skeleton request with new fields
 */
function sanitizeSkeletonRequest(payload: ItineraryRequest): ItineraryRequest {
	const sanitized = sanitizeItineraryRequest(payload);
	
	// Add skeleton-specific field sanitization
	if (payload.arrival_city) {
		sanitized.arrival_city = sanitizeUserInput(payload.arrival_city, 100);
	}
	if (payload.departure_city) {
		sanitized.departure_city = sanitizeUserInput(payload.departure_city, 100);
	}
	// Keep preferred_pattern for skeleton generation
	// delete sanitized.preferred_pattern;
	
	return sanitized;
}

/**
 * Generate skeleton preview - fast initial architecture (2-3s)
 * Uses NEW /skeleton endpoint
 */
export async function generateSkeleton(
	payload: ItineraryRequest,
	signal?: AbortSignal
): Promise<{ skeleton: SkeletonPreview; quality: QualityAssessment }> {
	// Enhanced rate limiting with browser fingerprinting
	const sessionId = generateSessionId();
	if (!apiRateLimiter.isAllowed(sessionId)) {
		throw new Error('🛡️ Rate limit exceeded. Please wait before trying again.');
	}

	// Comprehensive input sanitization
	const sanitizedPayload = sanitizeSkeletonRequest(payload);
	
	// Security validation
	if (!sanitizedPayload.destination?.trim()) {
		throw new Error('🚨 Invalid destination provided');
	}

	console.log('🔒 Generating skeleton with sanitized payload');
	
	// Generate skeleton with NEW endpoint
	const response = await withTimeout(
		createJobWithRetry(`${API_BASE}/skeleton`, sanitizedPayload, signal),
		15000,
		'generate skeleton'
	);

	if (!response.ok) {
		const text = await response.text().catch(() => '');
		throw new Error(`Skeleton generation failed (${response.status}): ${text}`);
	}

	const result = await response.json();
	return {
		skeleton: result.skeleton,
		quality: result.quality
	};
}

/**
 * Generate full itinerary from skeleton - slow detailed generation (30-60s)
 * Uses NEW /itinerary_from_skeleton endpoint
 */
export async function generateItineraryFromSkeleton(
	payload: ItineraryRequest,
	skeleton: SkeletonPreview,
	onStatus?: (state: JobState) => void,
	signal?: AbortSignal
): Promise<ItineraryResponse> {
	// Enhanced rate limiting with browser fingerprinting
	const sessionId = generateSessionId();
	if (!apiRateLimiter.isAllowed(sessionId)) {
		throw new Error('🛡️ Rate limit exceeded. Please wait before trying again.');
	}

	// Comprehensive input sanitization
	const sanitizedPayload = sanitizeSkeletonRequest(payload);
	
	// Security validation
	if (!sanitizedPayload.destination?.trim()) {
		throw new Error('🚨 Invalid destination provided');
	}

	console.log('🔒 Generating full itinerary from skeleton');
	onStatus?.('queued');
	
	// Combine request with skeleton data
	const combinedPayload = {
		...sanitizedPayload,
		skeleton
	};
	
	// Create job with NEW endpoint
	const createResponse = await withTimeout(
		createJobWithRetry(`${API_BASE}/itinerary_from_skeleton`, combinedPayload, signal),
		15000,
		'create itinerary from skeleton job'
	);

	if (!createResponse.ok) {
		const text = await createResponse.text().catch(() => '');
		throw new Error(`Itinerary generation failed (${createResponse.status}): ${text}`);
	}

	const createJson = (await createResponse.json()) as JobEnvelope;
	const jobId = createJson.job_id || createJson.id;
	if (!jobId) throw new Error('Itinerary job create succeeded but no job_id was returned');

	return waitForJob(jobId, onStatus, signal);
}

/**
 * Legacy hybrid API - kept for backwards compatibility
 * Create hybrid itinerary job - returns immediately with job_id
 * Uses /generate_hybrid_itinerary endpoint
 */
export async function createHybridItinerary(
	payload: ItineraryRequest,
	signal?: AbortSignal
): Promise<{ job_id: string }> {
	// Enhanced rate limiting with browser fingerprinting
	const sessionId = generateSessionId();
	if (!apiRateLimiter.isAllowed(sessionId)) {
		throw new Error('🛡️ Rate limit exceeded. Please wait before trying again.');
	}

	// Comprehensive input sanitization
	const sanitizedPayload = sanitizeSkeletonRequest(payload);
	
	// Security validation
	if (!sanitizedPayload.destination?.trim()) {
		throw new Error('🚨 Invalid destination provided');
	}

	console.log('🔒 Creating hybrid itinerary job with sanitized payload');
	
	// Create job with hybrid endpoint
	const createResponse = await withTimeout(
		createJobWithRetry(`${API_BASE}/generate_hybrid_itinerary`, sanitizedPayload, signal),
		15000,
		'create hybrid itinerary job'
	);

	if (!createResponse.ok) {
		const text = await createResponse.text().catch(() => '');
		throw new Error(`Hybrid job create failed (${createResponse.status}): ${text}`);
	}

	const createJson = await createResponse.json();
	const jobId = createJson.job_id || createJson.id;
	if (!jobId) throw new Error('Hybrid job create succeeded but no job_id was returned');

	return { job_id: jobId };
}

/**
 * Poll hybrid job status - gets skeleton preview and final result
 * Uses GET /jobs/{job_id} with enhanced response structure
 */
export async function pollHybridJob(
	jobId: string,
	signal?: AbortSignal
): Promise<HybridJobResponse> {
	const pollResponse = await withTimeout(
		fetch(`${API_BASE}/jobs/${jobId}?_t=${Date.now()}`, {
			method: 'GET',
			headers: {
				'Accept': 'application/json'
			},
			mode: 'cors',
			credentials: 'omit',
			cache: 'no-store',
			signal
		}),
		12000,
		'poll hybrid job status'
	);

	if (!pollResponse.ok) {
		if (pollResponse.status === 404) {
			throw new Error('Job not found or expired');
		}
		const text = await pollResponse.text().catch(() => '');
		throw new Error(`Job poll failed (${pollResponse.status}): ${text}`);
	}

	const job = await pollResponse.json();
	
	// Transform backend response to match our HybridJobResponse interface
	return {
		id: job.id || jobId,
		status: job.status as HybridJobStatus,
		skeleton: job.skeleton || null,
		quality: job.quality || null,
		result: job.result || null,
		error: job.error || null,
		updated_at: job.updated_at || new Date().toISOString()
	};
}

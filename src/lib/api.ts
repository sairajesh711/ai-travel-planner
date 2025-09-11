// src/lib/api.ts
import type { ItineraryRequest, ItineraryResponse, HybridJobResponse, HybridJobStatus, SkeletonPreview, QualityAssessment } from './types';

// === STREAMING API TYPES ===

export interface StreamingState {
	stage: 'analyzing' | 'anticipation' | 'skeleton_ready' | 'generating' | 'heartbeat' | 'complete' | 'error';
	message: string;
	progress: number;
	sequence?: number; // FIXED: Add sequence field for event ordering
	skeleton?: SkeletonPreview;
	quality?: QualityAssessment;
	itinerary?: ItineraryResponse;
	error?: string;
	canRetry?: boolean;
	jobId?: string; // Backend job correlation
	generationPath?: 'deterministic' | 'ai_strategic'; // Early UI layout hint
	// Path C: Minimal trip at a glance
	tripGlance?: {
		days: number;
		location: string;
		pattern: string;
	};
	// Path B: Enhanced skeleton preview data
	skeletonEnhanced?: {
		patternBadge: string;
		basesChips: Array<{name: string; nights: number}>;
		hasRelocations: boolean;
		reasoning?: string;
	};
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

/**
 * Usage tracking for 6-per-hour warning system
 */
export class UsageTracker {
	private static readonly STORAGE_KEY = 'atlas-usage-tracking';
	private static readonly MAX_HOURLY_USAGE = 6;
	
	static recordUsage(): void {
		if (typeof window === 'undefined') return;
		
		const now = Date.now();
		const usage = this.getUsageData();
		
		// Add current usage
		usage.push(now);
		
		// Clean old entries (older than 1 hour)
		const oneHourAgo = now - (60 * 60 * 1000);
		const recentUsage = usage.filter(timestamp => timestamp > oneHourAgo);
		
		localStorage.setItem(this.STORAGE_KEY, JSON.stringify(recentUsage));
	}
	
	static checkUsageWarning(): { shouldWarn: boolean; count: number; timeUntilReset: number } {
		if (typeof window === 'undefined') {
			return { shouldWarn: false, count: 0, timeUntilReset: 0 };
		}
		
		const now = Date.now();
		const usage = this.getUsageData();
		
		// Clean old entries
		const oneHourAgo = now - (60 * 60 * 1000);
		const recentUsage = usage.filter(timestamp => timestamp > oneHourAgo);
		
		// Calculate time until oldest entry expires
		const oldestEntry = Math.min(...recentUsage);
		const timeUntilReset = oldestEntry ? Math.max(0, (oldestEntry + (60 * 60 * 1000)) - now) : 0;
		
		return {
			shouldWarn: recentUsage.length >= this.MAX_HOURLY_USAGE,
			count: recentUsage.length,
			timeUntilReset
		};
	}
	
	private static getUsageData(): number[] {
		try {
			const stored = localStorage.getItem(this.STORAGE_KEY);
			return stored ? JSON.parse(stored) : [];
		} catch {
			return [];
		}
	}
}

/**
 * ❌ DEPRECATED - Legacy job-based itinerary generation
 * @deprecated Use generateItineraryStream() instead
 * Will be removed in future version
 */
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

// Connection management for cleanup
interface ConnectionState {
	id: string;
	isActive: boolean;
	startTime: number;
	lastHeartbeat: number;
	reader?: ReadableStreamDefaultReader<Uint8Array>; // Changed from EventSource
	jobId?: string; // Track backend job_id for correlation
	generationPath?: 'deterministic' | 'ai_strategic';
}

let activeConnections = new Map<string, ConnectionState>();

/**
 * Cleanup connection and notify backend
 */
async function cleanupConnection(connectionId: string): Promise<void> {
	try {
		const connection = activeConnections.get(connectionId);
		if (connection?.reader) {
			connection.reader.releaseLock();
		}
		activeConnections.delete(connectionId);
		
		// Notify backend for cleanup
		await fetch(`${API_BASE}/stream/${connectionId}`, {
			method: 'DELETE',
			headers: { 'Accept': 'application/json' }
		}).catch(() => {
			// Cleanup failed - connection already closed
		});
	} catch (e) {
		console.debug('Connection cleanup completed:', connectionId);
	}
}

/**
 * Fallback to two-call pattern when streaming fails
 */
async function fallbackToTwoCallPattern(
	payload: ItineraryRequest,
	callbacks: StreamingCallbacks,
	signal?: AbortSignal
): Promise<void> {
	try {
		callbacks.onUpdate({
			stage: 'analyzing',
			message: 'Switching to backup method - drafting the high-level plan first...',
			progress: 5
		});

		// Step 1: Generate skeleton
		const { skeleton, quality } = await generateSkeleton(payload, signal);
		
		callbacks.onUpdate({
			stage: 'skeleton_ready',
			message: 'Plan structure ready! Now generating your detailed itinerary...',
			progress: 20,
			skeleton,
			quality
		});

		// Step 2: Generate full itinerary
		const itinerary = await generateItineraryFromSkeleton(
			payload, 
			skeleton,
			(state) => {
				const progressMap: Record<string, number> = {
					'queued': 25,
					'running': 60,
					'done': 100,
					'error': 0
				};
				
				callbacks.onUpdate({
					stage: state === 'running' ? 'generating' : 
					       state === 'done' ? 'complete' : 
					       state === 'error' ? 'error' : 'analyzing',
					message: state === 'running' ? 'Creating your detailed daily plans...' :
					        state === 'done' ? 'Your adventure is ready!' :
					        state === 'error' ? 'Generation failed' : 'Processing...',
					progress: progressMap[state] || 30,
					skeleton
				});
			},
			signal
		);

		callbacks.onUpdate({
			stage: 'complete',
			message: 'Your adventure is ready!',
			progress: 100,
			itinerary
		});
		
		callbacks.onComplete(itinerary);
		
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : 'Fallback generation failed';
		callbacks.onError(errorMessage);
	}
}

/**
 * Generate itinerary with fetch + ReadableStream streaming (CRITICAL: EventSource can't POST)
 * Single-button auto-flow: skeleton appears quickly → progress → full itinerary
 */
export async function generateItineraryStream(
	payload: ItineraryRequest,
	callbacks: StreamingCallbacks,
	signal?: AbortSignal
): Promise<void> {
	// Check usage tracking and show warning if approaching limit
	const usageCheck = UsageTracker.checkUsageWarning();
	if (usageCheck.shouldWarn) {
		const minutes = Math.ceil(usageCheck.timeUntilReset / (1000 * 60));
		const warningMessage = `⚠️ You've used ${usageCheck.count}/6 generations this hour. Limit resets in ${minutes} minutes.`;
		
		if (usageCheck.count >= 6) {
			throw new Error(`🚫 Hourly generation limit reached (6/6). Please wait ${minutes} minutes before trying again.`);
		} else {
			console.warn(warningMessage);
			// Show warning to user via callback
			callbacks.onUpdate({
				stage: 'analyzing',
				message: `${warningMessage} Proceeding with generation...`,
				progress: 0
			});
			await new Promise(resolve => setTimeout(resolve, 2000)); // Show warning for 2s
		}
	}

	// Enhanced rate limiting with browser fingerprinting
	const sessionId = generateSessionId();
	if (!apiRateLimiter.isAllowed(sessionId)) {
		throw new Error('🛡️ Rate limit exceeded. Please wait before trying again.');
	}

	// Record usage for tracking
	UsageTracker.recordUsage();

	// Comprehensive input sanitization
	const sanitizedPayload = sanitizeSkeletonRequest(payload);
	
	// Security validation
	if (!sanitizedPayload.destination?.trim()) {
		throw new Error('🚨 Invalid destination provided');
	}

	console.log('🚀 Starting fetch + ReadableStream streaming itinerary generation');
	console.log('🔗 API Base:', API_BASE);
	console.log('📦 Payload:', sanitizedPayload);
	
	// Initial progress state
	callbacks.onUpdate({
		stage: 'analyzing',
		message: 'Analyzing your destination...',
		progress: 0
	});

	// Generate unique connection ID for cleanup tracking
	const connectionId = crypto.randomUUID();
	let skeleton: SkeletonPreview | undefined;
	let isGenerating = false;
	let currentPath: 'deterministic' | 'ai_strategic' | undefined;
	let hasCompleted = false; // CRITICAL FIX: Prevent end-of-stream fallback after completion
	
	// FIXED: Declare timeout and monitor variables in proper scope
	let handshakeTimeout: NodeJS.Timeout | undefined;
	let progressiveTimeout1: NodeJS.Timeout | undefined;
	let progressiveTimeout2: NodeJS.Timeout | undefined;
	let generationTimeout: NodeJS.Timeout | undefined;
	let heartbeatMonitor: NodeJS.Timeout | undefined;
	let missedHeartbeats = { count: 0 };
	
	// Prevent multiple concurrent streams
	if (Array.from(activeConnections.values()).some(conn => conn.isActive)) {
		throw new Error('⚠️ Generation already in progress. Please wait for completion.');
	}

	// Handshake timeout for auto-fallback to two-call pattern
	const HANDSHAKE_TIMEOUT = 20000; // 20 seconds - more generous for slow networks
	const HEARTBEAT_GRACE_MS = 30000; // 30 seconds - earlier detection of failures

	try {
		isGenerating = true;
		
		// FIXED: Use AbortController for proper cleanup
		const streamController = new AbortController();
		console.log('📡 Making streaming request to:', `${API_BASE}/generate_itinerary_stream`);
		const response = await fetch(`${API_BASE}/generate_itinerary_stream`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'Accept': 'text/event-stream',
				'X-Connection-ID': connectionId
				// ✅ Minimal headers to avoid preflight issues
			},
			body: JSON.stringify(sanitizedPayload),
			signal: streamController.signal
		});
		
		console.log('📊 Response status:', response.status, response.statusText);
		console.log('📋 Response headers:', Object.fromEntries(response.headers.entries()));
		
		if (!response.ok) {
			const text = await response.text().catch(() => '');
			console.error('❌ Stream request failed:', response.status, text);
			throw new Error(`Stream failed (${response.status}): ${text}`);
		}

		const reader = response.body?.getReader();
		if (!reader) {
			throw new Error('No response stream available');
		}
		
		// Register connection for tracking  
		const connectionState: ConnectionState = {
			id: connectionId,
			isActive: true,
			startTime: Date.now(),
			lastHeartbeat: Date.now(),
			reader
		};
		activeConnections.set(connectionId, connectionState);

		// Set generous timeout (8 minutes for complex generations) 
		const GENERATION_TIMEOUT = 8 * 60 * 1000;
		const HEARTBEAT_TIMEOUT = 5 * 60 * 1000; // 5 minutes - increased for complex itinerary generation
		
		// Progressive handshake timeout with better UX messaging
		let hasReceivedFirstEvent = false;
		let handshakePhase = 0;
		
		// Progressive messaging for slow connections
		progressiveTimeout1 = setTimeout(() => {
			if (!hasReceivedFirstEvent && handshakePhase === 0) {
				handshakePhase = 1;
				callbacks.onUpdate({
					stage: 'analyzing',
					message: 'Still working on your trip analysis...',
					progress: 2
				});
			}
		}, 8000);
		
		progressiveTimeout2 = setTimeout(() => {
			if (!hasReceivedFirstEvent && handshakePhase === 1) {
				handshakePhase = 2;
				callbacks.onUpdate({
					stage: 'analyzing',
					message: 'Taking longer than usual, switching to backup method...',
					progress: 3
				});
			}
		}, 15000);
		
		handshakeTimeout = setTimeout(() => {
			if (!hasReceivedFirstEvent) {
				console.warn('🔄 No SSE event received within 20s, falling back to two-call pattern');
				streamController.abort(); // FIXED: Abort the fetch
				reader.releaseLock();
				cleanupConnection(connectionId);
				// Trigger automatic fallback to skeleton → full generation
				return fallbackToTwoCallPattern(sanitizedPayload, callbacks, signal);
			}
		}, HANDSHAKE_TIMEOUT);
		
		generationTimeout = setTimeout(() => {
			reader.releaseLock();
			callbacks.onError('Generation timed out after 8 minutes', skeleton);
			cleanupConnection(connectionId);
		}, GENERATION_TIMEOUT);
		
		// Heartbeat monitoring for Path B operations
		heartbeatMonitor = setInterval(() => {
			const now = Date.now();
			const connection = activeConnections.get(connectionId);
			
			if (connection && now - connection.lastHeartbeat > HEARTBEAT_TIMEOUT) {
				// Heartbeat missed - connection likely failed
				console.warn('💔 Heartbeat timeout - connection may have failed');
				reader.releaseLock();
				callbacks.onError('Connection lost during generation', skeleton);
				cleanupConnection(connectionId);
			}
		}, 10000); // Check every 10 seconds

		// IMPROVED: Process ReadableStream chunks with sequence tracking
		console.log('🔄 Starting to read stream chunks...');
		const decoder = new TextDecoder();
		let buffer = '';
		let chunkCount = 0;
		let lastSequence = 0;

		try {
			while (true) {
				const { done, value } = await reader.read();
				chunkCount++;
				
				if (chunkCount <= 5) { // Log first 5 chunks for debugging
					console.log(`📦 Chunk ${chunkCount}:`, done ? 'DONE' : `${value?.length} bytes`);
				}
				
				if (done) {
					console.log('📡 Stream completed normally');
					break;
				}
				
				// Update activity timestamp on any data
				const connection = activeConnections.get(connectionId);
				if (connection) {
					connection.lastHeartbeat = Date.now();
				}
				
				buffer += decoder.decode(value, { stream: true });
				
				// Process complete SSE frames (ending with \n\n)
				let frameEnd;
				while ((frameEnd = buffer.indexOf('\n\n')) !== -1) {
					const frame = buffer.substring(0, frameEnd);
					buffer = buffer.substring(frameEnd + 2);
					
					if (!frame.trim()) continue;
					
					// Parse SSE frame
					const lines = frame.split('\n');
					let eventType = 'message'; // Default per SSE spec
					const dataLines: string[] = [];
					
					for (const line of lines) {
						if (line.startsWith('event: ')) {
							eventType = line.substring(7).trim();
						} else if (line.startsWith('data: ')) {
							dataLines.push(line.substring(6));
						}
					}
					
					if (dataLines.length === 0) continue;
					
					// Join multiple data lines with \n per SSE spec
					const jsonStr = dataLines.join('\n');
					
					try {
						const data = JSON.parse(jsonStr);
						console.log(`🔍 Parsed SSE frame [${eventType}]:`, data.stage || data.type || eventType, `(${jsonStr.length} chars)`);
						
						// DEBUG: Log skeleton events specifically
						if (eventType === 'skeleton' || data.stage === 'skeleton') {
							console.log('🏗️ SKELETON FRAME DETECTED - RAW DATA:', jsonStr);
						}
						
						// IMPROVED: Sequence validation for reliable ordering
						if (data.sequence !== undefined) {
							if (data.sequence <= lastSequence) {
								console.warn(`⚠️ Duplicate/old sequence: ${data.sequence} (last: ${lastSequence})`);
								continue; // Skip duplicate events
							}
							if (data.sequence > lastSequence + 1) {
								console.warn(`⚠️ Sequence gap detected: ${lastSequence} → ${data.sequence}`);
								// Could implement buffering here for out-of-order events
							}
							lastSequence = data.sequence;
						}
						
						// Content-based fallback: treat any JSON with daily_plan as complete
						if (data.daily_plan && !data.stage && !data.type) {
							data.stage = 'complete';
							data.itinerary = data;
							console.log(`🎯 Content fallback: detected complete event from daily_plan`);
						}
						
						// Clear handshake timeout on first event
						if (!hasReceivedFirstEvent) {
							hasReceivedFirstEvent = true;
							clearTimeout(handshakeTimeout);
							clearTimeout(progressiveTimeout1);
							clearTimeout(progressiveTimeout2);
							missedHeartbeats.count = 0; // Reset heartbeat counter
						}
						
						// Track job_id for correlation and debugging
						if (data.job_id) {
							const connection = activeConnections.get(connectionId);
							if (connection) {
								connection.jobId = data.job_id;
							}
							console.log(`📊 Event correlation: job_id=${data.job_id}, connectionId=${connectionId}`);
						}

						// Handle route event for path detection (legacy data.path support)
						if (data.path) {
							currentPath = data.path;
							const connection = activeConnections.get(connectionId);
							if (connection) {
								connection.generationPath = data.path;
							}
							console.log(`🛤️ Detected generation path: ${currentPath}`);
						}
						
						// Store skeleton when received (supports both data shapes)
						if (data.skeleton?.architecture || data.architecture) {
							const raw = data.skeleton ?? data;
							skeleton = {
								architecture: raw.architecture,
								timeline: raw.timeline ?? [],
								unique_bases: raw.unique_bases ?? []
							};
						}
						
						// Process the event
						const shouldExit = await handleStreamEvent({
							type: data.stage || data.type || eventType,
							...data
						}, callbacks, skeleton, () => {
							// Completion cleanup function
							hasCompleted = true;
							if (handshakeTimeout) clearTimeout(handshakeTimeout);
							if (progressiveTimeout1) clearTimeout(progressiveTimeout1);
							if (progressiveTimeout2) clearTimeout(progressiveTimeout2);
							if (generationTimeout) clearTimeout(generationTimeout);
							if (heartbeatMonitor) clearInterval(heartbeatMonitor);
							reader.releaseLock();
							cleanupConnection(connectionId);
						}, currentPath, missedHeartbeats);
						
						// If complete event processed, exit immediately
						if (shouldExit) {
							return;
						}
						
					} catch (parseError) {
						console.warn('Failed to parse SSE frame:', jsonStr, parseError);
					}
				}
			}
		} catch (streamError) {
			console.warn('📡 Stream reading error:', (streamError as Error).message);
			// Handle stream reading errors here
			if (skeleton) {
				callbacks.onError('Connection interrupted during generation', skeleton);
			} else {
				callbacks.onError('Stream connection failed', skeleton);
			}
			cleanupConnection(connectionId);
			return;
		}
		
		// Stream completed normally - end-of-stream fallback
		console.log('📡 Stream completed normally without explicit complete event');
		
		// CRITICAL FIX: Don't run fallback if we already completed successfully
		if (hasCompleted) {
			console.log('✅ Stream already completed successfully, skipping fallback');
			return;
		}
		
		if (skeleton) {
			console.log('🔄 End-of-stream fallback: Using skeleton to fetch complete itinerary');
			// Show securing message for better UX
			callbacks.onUpdate({
				stage: 'generating',
				message: 'Securing your itinerary from backup...',
				progress: 90,
				skeleton
			});
			
			// FIXED: Send combined payload (original request + skeleton)
			const combinedPayload = {
				...sanitizedPayload, // All original request fields
				skeleton: skeleton  // Add skeleton data
			};
			const fallbackResponse = await fetch(`${API_BASE}/itinerary_from_skeleton`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(combinedPayload)
			});
			
			if (fallbackResponse.ok) {
				const itinerary = await fallbackResponse.json();
				callbacks.onUpdate({
					stage: 'complete',
					message: 'Your adventure is ready!',
					progress: 100,
					itinerary
				});
				callbacks.onComplete(itinerary);
			} else {
				callbacks.onError('Failed to complete itinerary from skeleton', skeleton);
			}
		} else {
			console.warn('📡 Stream ended without complete event or skeleton - offering retry');
			callbacks.onError('Connection lost during generation. Please try again.', skeleton);
		}
		
		cleanupConnection(connectionId);
		
} catch (streamError) {
		console.warn('📡 Stream interrupted:', (streamError as Error).message);
		
		// If we have skeleton and connection info, offer graceful degradation
		if (skeleton) {
			console.log('🔄 Stream interrupted, but skeleton available. Offering fallback...');
			callbacks.onUpdate({
				stage: 'error',
				message: 'Connection interrupted, but your trip structure is preserved',
				progress: 15,
				error: 'Stream connection failed',
				skeleton,
				canRetry: true
			});
		} else {
			callbacks.onError('Stream connection failed', skeleton);
		}
		
		cleanupConnection(connectionId);
	} finally {
		if (handshakeTimeout) clearTimeout(handshakeTimeout);
		if (progressiveTimeout1) clearTimeout(progressiveTimeout1);
		if (progressiveTimeout2) clearTimeout(progressiveTimeout2);
		if (generationTimeout) clearTimeout(generationTimeout);
		if (heartbeatMonitor) clearInterval(heartbeatMonitor);
		isGenerating = false;
	}
}

/**
 * Handle individual stream events with user-focused updates
 * Compatible with both EventSource and manual event handling
 */
async function handleStreamEvent(
	data: any, 
	callbacks: StreamingCallbacks, 
	currentSkeleton?: SkeletonPreview,
	onComplete?: () => void,
	currentPath?: 'deterministic' | 'ai_strategic',
	missedHeartbeats?: { count: number }
): Promise<boolean> { // Returns true if should exit stream
	const eventType = data.type || data.stage || 'unknown';
	
	switch (eventType) {
		case 'routing':
			// NEW: Early routing event for UI layout
			console.log(`🛤️ Routing decision: ${data.path} - ${data.reasoning}`);
			callbacks.onUpdate({
				stage: 'analyzing', 
				message: data.message || `Using ${data.path} generation path`,
				progress: 5, // Consistent 5% for routing
				// Store path info for UI layout decisions
				...(data.path && { generationPath: data.path })
			});
			break;

		case 'progress':
		case 'planning':
		case 'analyzing':
			// Improved progress mapping: 5-15% for analysis phase
			const analysisProgress = data.progress ? Math.max(5, Math.min(15, data.progress)) : 10;
			callbacks.onUpdate({
				stage: 'analyzing',
				message: data.message || 'Processing your trip requirements...',
				progress: analysisProgress,
				skeleton: currentSkeleton
			});
			break;

		case 'heartbeat':
			// Backend sending keep-alive (every 35s during Path B)
			if (data.heartbeat) {
				if (missedHeartbeats) missedHeartbeats.count = 0; // Reset counter on heartbeat
				
				// Progressive heartbeat messages with increasing progress
				const heartbeatIndex = Math.min(3, Math.floor((data.progress || 50) / 20));
				const heartbeatMessages = [
					'Building your perfect itinerary...',
					'Finding the best activities for you...',
					'Crafting detailed recommendations...',
					'Almost there, adding finishing touches...'
				];
				
				// Improved progress: gradual increase 25% → 85%
				const heartbeatProgress = Math.max(25, Math.min(85, data.progress || (25 + heartbeatIndex * 15)));
				
				callbacks.onUpdate({
					stage: 'generating',
					message: data.message || heartbeatMessages[heartbeatIndex],
					progress: heartbeatProgress,
					skeleton: currentSkeleton
				});
			} else {
				if (missedHeartbeats) {
					missedHeartbeats.count++;
					if (missedHeartbeats.count >= 2) {
						console.warn('⚠️ Multiple heartbeats missed - connection may be unstable');
					}
				}
			}
			break;

		case 'skeleton':
			console.log('🏗️ ENTERING SKELETON CASE HANDLER');
			console.log('📊 Skeleton event data:', JSON.stringify(data, null, 2));
			console.log('🛤️ CRITICAL DEBUG - generationPath analysis:', {
				dataPath: data.path,
				currentPathVariable: typeof currentPath !== 'undefined' ? currentPath : 'UNDEFINED',
				rawPathUsed: data.path || (typeof currentPath !== 'undefined' ? currentPath : 'ai_strategic')
			});
			// Support both data shapes and add guards (supports both shapes)
			const raw = data.skeleton ?? data;
			console.log('📋 Raw skeleton after extraction:', raw);
			const skeleton = {
				architecture: raw.architecture,
				timeline: Array.isArray(raw.timeline) ? raw.timeline : [],
				unique_bases: Array.isArray(raw.unique_bases) ? raw.unique_bases : [],
				trip_structure: raw.trip_structure // ✅ Include the trip_structure with base_allocation
			};
			const quality = data.quality;
			
			// IMPROVED: Use backend's path field as source of truth
			// Fix: Handle both "strategic_ai" and "ai_strategic" values from backend
			// Fix: Handle case where currentPath might be undefined
			const rawPath = data.path || (typeof currentPath !== 'undefined' ? currentPath : 'ai_strategic');
			const generationPath = rawPath === 'strategic_ai' ? 'ai_strategic' : rawPath;
			const isPathC = generationPath === 'deterministic';
			
			console.log('🔧 Path normalization:', {
				rawPath,
				normalizedPath: generationPath,
				isPathC,
				willTriggerPathB: !isPathC,
				aboutToCall: !isPathC ? 'callbacks.onUpdate (Path B)' : 'callbacks.onUpdate (Path C)'
			});
			
			if (isPathC) {
				// Path C: Anticipation Panel → Direct to full itinerary
				callbacks.onUpdate({
					stage: 'anticipation',
					message: 'Crafting your perfect city adventure...',
					progress: 20, // Consistent 20% for skeleton milestone
					// Include minimal "trip at a glance" data
					tripGlance: {
						days: skeleton.timeline?.length || 3,
						location: skeleton.unique_bases?.[0] || 'Your destination',
						pattern: skeleton.architecture?.pattern === 'single_base' ? 'City Explorer' : 'Multi-Stop'
					}
				});
			} else {
				// Path B: Full Skeleton Preview (2-3s)
				console.log('🚀 API CALLING callbacks.onUpdate with skeleton data');
				callbacks.onUpdate({
					stage: 'skeleton_ready',
					message: 'Trip structure complete! Drafting your daily adventures...',
					progress: 20, // Consistent 20% for skeleton milestone
					skeleton,
					quality,
					generationPath,
					// Enhanced skeleton data for rich preview
					skeletonEnhanced: {
						patternBadge: skeleton.architecture?.pattern === 'single_base' ? 'Single-Base' :
						              skeleton.architecture?.pattern === 'multi_hub' ? 'Multi-Hub' : 'Linear',
						basesChips: (skeleton.unique_bases || []).map((base: string) => ({
							name: base,
							nights: (skeleton.timeline || []).filter((day: any) => day.base_location === base).length
						})),
						hasRelocations: (skeleton.timeline || []).some((day: any) => day.is_travel_day),
						reasoning: skeleton.architecture?.rationale
					}
				});
			}
			break;

		case 'generating':
		case 'activities': 
		case 'logistics':
		case 'finalizing':
		case 'progress_update':
			// Improved progress mapping: 20-90% for generation phase
			const generatingProgress = data.progress ? 
				Math.max(20, Math.min(90, data.progress)) : 
				45; // Default to 45% if no progress provided
				
			callbacks.onUpdate({
				stage: 'generating',
				message: data.message || 'Building your perfect itinerary...',
				progress: generatingProgress,
				skeleton: currentSkeleton
			});
			break;

		case 'complete':
			const itinerary = data.itinerary || data.result || data; // FIXED: Also try the whole data object
			if (itinerary) {
				callbacks.onUpdate({
					stage: 'complete',
					message: 'Your adventure is ready!',
					progress: 100,
					itinerary
				});
				callbacks.onComplete(itinerary);
				
				// CRITICAL FIX: Clean up and exit to prevent fallback
				if (onComplete) {
					onComplete();
				}
				return true; // Exit stream processing
			} else {
				console.warn('Complete event received but no itinerary data found:', data);
			}
			break;

		case 'error':
			const errorMessage = data.message || data.error || 'Generation failed';
			
			// IMPROVED: Smart error recovery suggestions
			let smartSuggestion = 'Please try again.';
			let canRetry = data.recoverable !== false;
			
			if (errorMessage.toLowerCase().includes('network') || errorMessage.toLowerCase().includes('connection')) {
				if (currentSkeleton) {
					smartSuggestion = 'Continue from your trip structure?';
				} else {
					smartSuggestion = 'Check your connection and try again.';
				}
			} else if (errorMessage.toLowerCase().includes('timeout')) {
				smartSuggestion = 'Switch to faster generation method?';
			} else if (errorMessage.toLowerCase().includes('server') || errorMessage.toLowerCase().includes('500')) {
				smartSuggestion = 'Try adjusting your destination or dates.';
			} else if (errorMessage.toLowerCase().includes('rate limit')) {
				canRetry = false;
				smartSuggestion = 'Please wait before trying again.';
			}
			
			callbacks.onUpdate({
				stage: 'error',
				message: `${errorMessage}. ${smartSuggestion}`,
				progress: 0,
				error: errorMessage,
				canRetry,
				skeleton: currentSkeleton
			});
			callbacks.onError(`${errorMessage}. ${smartSuggestion}`, currentSkeleton);
			break;

		default:
			console.log('Unknown stream event:', eventType, data);
			// Try to extract meaningful progress info even from unknown events
			if (data.progress !== undefined) {
				callbacks.onUpdate({
					stage: 'generating',
					message: data.message || 'Processing...',
					progress: Math.max(0, Math.min(100, data.progress)),
					skeleton: currentSkeleton
				});
			}
			break;
	}
	
	return false; // Continue processing unless complete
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
	
	// FIXED: Direct synchronous response (no job polling)
	const response = await withTimeout(
		fetch(`${API_BASE}/itinerary_from_skeleton`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'Accept': 'application/json'
			},
			body: JSON.stringify(combinedPayload),
			signal
		}),
		15000,
		'generate itinerary from skeleton'
	);

	if (!response.ok) {
		const text = await response.text().catch(() => '');
		throw new Error(`Itinerary generation failed (${response.status}): ${text}`);
	}

	// Return itinerary directly (no job polling)
	const itinerary = await response.json();
	return itinerary as ItineraryResponse;
}

/**
 * ❌ DEPRECATED - Legacy hybrid API 
 * @deprecated Use generateItineraryStream() or fallbackToTwoCallPattern() instead
 * Will be removed in future version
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
 * ❌ DEPRECATED - Poll hybrid job status
 * @deprecated Use generateItineraryStream() instead
 * Will be removed in future version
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

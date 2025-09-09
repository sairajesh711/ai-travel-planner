// Test streaming integration
import { generateItineraryStream } from './api';

export async function testLiveStreaming() {
    console.log('🧪 Testing live streaming integration...');
    
    const testPayload = {
        destination: 'Paris',
        start_date: '2024-12-01',
        duration_days: 3,
        interests: ['food', 'art'],
        travelers_count: 1,
        budget_level: 'comfortable' as const,
        pace: 'balanced' as const
    };
    
    let receivedSkeleton = false;
    let receivedComplete = false;
    
    try {
        await generateItineraryStream(testPayload, {
            onUpdate: (state) => {
                console.log(`📊 Stream update: ${state.stage} (${state.progress}%)`, state.message);
                
                if (state.skeleton) {
                    console.log('🗺️ Skeleton received:', state.skeleton);
                    receivedSkeleton = true;
                }
            },
            onComplete: (itinerary) => {
                console.log('✅ Stream completed with itinerary:', itinerary.destination);
                receivedComplete = true;
            },
            onError: (error, skeleton) => {
                console.error('❌ Stream error:', error);
                if (skeleton) {
                    console.log('🦴 Skeleton preserved for retry:', skeleton);
                }
            }
        });
        
        console.log('🎯 Test results:', { receivedSkeleton, receivedComplete });
        
    } catch (error) {
        console.error('🚨 Test failed:', error);
    }
}

/**
 * Test usage tracking system
 */
export async function testUsageTracking() {
    console.log('🧪 Testing usage tracking system...');
    
    try {
        // Dynamic import to test usage tracking
        const { UsageTracker } = await import('./api');
        
        // Test multiple usage records
        for (let i = 0; i < 8; i++) {
            UsageTracker.recordUsage();
            const check = UsageTracker.checkUsageWarning();
            console.log(`Usage ${i + 1}: ${check.count}/6, shouldWarn: ${check.shouldWarn}, resetIn: ${Math.ceil(check.timeUntilReset / (1000 * 60))}min`);
            
            if (check.shouldWarn && i >= 5) {
                console.warn('⚠️ Usage warning triggered!');
            }
        }
        
        // Test reset by manipulating localStorage
        const stored = localStorage.getItem('atlas-usage-tracking');
        console.log('📊 Current usage data:', stored);
        
        // Simulate old entries (should be filtered out)
        const twoHoursAgo = Date.now() - (2 * 60 * 60 * 1000);
        const oldUsage = [twoHoursAgo, twoHoursAgo + 1000, Date.now()];
        localStorage.setItem('atlas-usage-tracking', JSON.stringify(oldUsage));
        
        const cleanedCheck = UsageTracker.checkUsageWarning();
        console.log('✅ After cleanup - Usage:', cleanedCheck.count, 'shouldWarn:', cleanedCheck.shouldWarn);
        
    } catch (error) {
        console.error('🚨 Usage tracking test failed:', error);
    }
}

// Add to window for browser console testing
if (typeof window !== 'undefined') {
    (window as any).testLiveStreaming = testLiveStreaming;
    (window as any).testUsageTracking = testUsageTracking;
}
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

// Add to window for browser console testing
if (typeof window !== 'undefined') {
    (window as any).testLiveStreaming = testLiveStreaming;
}
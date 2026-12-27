/**
 * Simple test script to verify ML system implementation
 * This can be run to test the MLAnalyzer and TrainingDataManager
 */

import { MLAnalyzer } from './MLAnalyzer';
import { TrainingDataManager } from './TrainingDataManager';
import { ConversationFeatures } from '../interfaces/MLInterfaces';

async function testMLSystem() {
  console.log('🧪 Testing ML System Implementation...\n');

  try {
    // Test MLAnalyzer
    console.log('1. Testing MLAnalyzer...');
    const mlAnalyzer = new MLAnalyzer();
    
    // Test model creation
    await mlAnalyzer.loadModel(); // This will create a new model since none exists
    console.log('✅ Model created successfully');
    
    // Test feature extraction
    const testFeatures: ConversationFeatures = {
      messageDuration: 2.5,
      messageCount: 15,
      participationBalance: 0.6,
      intentDetected: 1,
      contactShared: 1,
      escalationSpeed: 0.8,
      obfuscationUsed: 0,
      timeToFirstIntent: 1.0,
      timeToContactShare: 2.0,
      messageComplexity: 0.4,
      symbolDensity: 0.1
    };
    
    // Test prediction
    const prediction = await mlAnalyzer.predict(testFeatures);
    console.log(`✅ Prediction test: ${(prediction * 100).toFixed(2)}% violation probability`);
    
    // Test model info
    const modelInfo = mlAnalyzer.getModelInfo();
    console.log(`✅ Model info: Loaded=${modelInfo.loaded}, Architecture=${modelInfo.architecture}`);

    // Test TrainingDataManager
    console.log('\n2. Testing TrainingDataManager...');
    const trainingManager = new TrainingDataManager();
    
    // Test data collection
    const trainingData = await trainingManager.collectTrainingData(50);
    console.log(`✅ Collected ${trainingData.length} training examples`);
    
    // Test data preprocessing
    const { processedData, stats } = await trainingManager.preprocessTrainingData(trainingData);
    console.log(`✅ Preprocessed data: ${processedData.length} examples`);
    console.log(`   - Positive examples: ${stats.positiveExamples}`);
    console.log(`   - Negative examples: ${stats.negativeExamples}`);
    console.log(`   - Class balance: ${(stats.classBalance * 100).toFixed(1)}%`);
    
    // Test model training (with small dataset)
    console.log('\n3. Testing Model Training...');
    const trainingResult = await mlAnalyzer.trainModel(processedData);
    console.log(`✅ Training completed:`);
    console.log(`   - Accuracy: ${(trainingResult.accuracy * 100).toFixed(2)}%`);
    console.log(`   - Loss: ${trainingResult.loss.toFixed(4)}`);
    console.log(`   - Epochs: ${trainingResult.epochs}`);
    console.log(`   - Meets threshold: ${trainingResult.meetsAccuracyThreshold}`);
    
    // Test model saving
    if (trainingResult.meetsAccuracyThreshold) {
      const version = await mlAnalyzer.saveModel('test-version');
      console.log(`✅ Model saved as version: ${version}`);
    }
    
    // Clean up
    mlAnalyzer.dispose();
    trainingManager.dispose();
    
    console.log('\n🎉 All tests passed! ML system is working correctly.');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  testMLSystem().catch(console.error);
}

export { testMLSystem };
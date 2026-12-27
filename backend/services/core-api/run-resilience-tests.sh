#!/bin/bash
# Run error handling and resilience tests

npm test -- --testPathPattern="errorHandling.resilience" --run --forceExit --detectOpenHandles

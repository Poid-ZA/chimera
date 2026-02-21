# Contributing to CHIMERA

Thank you for your interest in contributing to CHIMERA! This document outlines how to contribute.

---

## Code of Conduct

- Be respectful and inclusive
- Test your changes before submitting
- Document your code
- Follow existing code style
- No spam or self-promotion

---

## Getting Started

### 1. Fork & Clone

```bash
git clone https://github.com/your-username/chimera.git
cd chimera
npm install
```

### 2. Create Feature Branch

```bash
git checkout -b feature/your-feature-name
```

Use descriptive names:
- `feature/add-lstm-prediction`
- `fix/telegram-timeout-issue`
- `docs/improve-setup-guide`
- `test/add-backtest-cases`

### 3. Make Changes

Follow existing code style:
- Use 2-space indentation
- Async/await over callbacks
- Descriptive variable names
- Comment complex logic

### 4. Test Your Changes

```bash
npm run lint
npm run test:unit
npm run test:paper
```

All tests must pass before submitting.

### 5. Commit & Push

```bash
git add .
git commit -m "feat: Add feature description"
git push origin feature/your-feature-name
```

Use conventional commits:
- `feat:` — New feature
- `fix:` — Bug fix
- `docs:` — Documentation
- `test:` — Tests
- `refactor:` — Code refactor

### 6. Open Pull Request

1. Go to GitHub repository
2. Click **Pull Requests** → **New Pull Request**
3. Select your branch
4. Fill in description:
   - What does this PR do?
   - Why is it needed?
   - Any breaking changes?
5. Submit

---

## Areas for Contribution

### 🎯 Features
- [ ] Add MACD indicator
- [ ] Add Bollinger Bands
- [ ] Add moving average crossover strategy
- [ ] Add live dashboard (web UI)
- [ ] Add multi-exchange support
- [ ] Add futures trading support
- [ ] Add alert webhooks

### 🐛 Bugs
- Report bugs in **Issues** with:
  - What happened
  - What should happen
  - Steps to reproduce
  - Logs (if applicable)

### 📚 Documentation
- Improve README
- Add examples
- Fix typos
- Add trading tutorials
- Add API documentation

### 🧪 Tests
- Add unit tests
- Add integration tests
- Add edge case tests
- Improve test coverage

### 🔧 DevOps
- Add GitHub Actions CI/CD
- Add Docker support
- Add configuration management
- Improve error handling

---

## Code Style

### JavaScript
```javascript
// Good: descriptive names, comments
const calculatePositionSize = (equity, riskPercent, stopLossPercent) => {
  const riskAmount = equity * (riskPercent / 100);
  // Position size = risk amount / stop loss %
  const positionSize = (riskAmount / stopLossPercent) * 100;
  return Math.min(positionSize, equity * 0.2); // Cap at 20%
};

// Bad: cryptic names, no comments
const ps = (e, r, s) => {
  return (e * (r / 100) / s) * 100;
};
```

### Async/Await
```javascript
// Good
async function fetchPrice(symbol) {
  try {
    const price = await exchange.getPrice(symbol);
    return price;
  } catch (error) {
    logger.error(`Failed to get price for ${symbol}`, error);
    throw error;
  }
}

// Bad: Callbacks
function fetchPrice(symbol, callback) {
  exchange.getPrice(symbol, (err, price) => {
    if (err) callback(err);
    else callback(null, price);
  });
}
```

### Error Handling
```javascript
// Good: specific error handling
try {
  const order = await placeLimitOrder(symbol, side, quantity, price);
} catch (error) {
  if (error.message.includes('Insufficient balance')) {
    logger.warn('Not enough balance', { symbol, quantity });
  } else if (error.message.includes('Invalid symbol')) {
    logger.error('Trading pair not found', { symbol });
  } else {
    logger.error('Order failed', error);
  }
}

// Bad: catch-all without context
try {
  const order = await placeLimitOrder(symbol, side, quantity, price);
} catch (error) {
  console.log('Error'); // Useless
}
```

---

## Testing Guidelines

### Unit Tests
```javascript
test('calculateRSI returns value between 0-100', () => {
  const prices = [45000, 45100, 45200, ...]; // 100+ prices
  const rsi = calculateRSI(prices, 14);
  assert(rsi >= 0 && rsi <= 100);
});
```

### Integration Tests
```javascript
test('DCA buy fills correctly in paper mode', async () => {
  const engine = new TradingEngine();
  await engine.initialize();
  
  engine.dcaStrategy.shouldScheduledBuy = () => true;
  await engine.processSignals();
  
  const pos = engine.dcaStrategy.getPositions()['BTCUSDT'];
  assert(pos && pos.quantity > 0);
});
```

### Run Tests
```bash
npm run test:unit        # Unit tests only
npm run test:paper       # Paper mode integration
npm run backtest         # Historical replay
npm test                 # All tests
```

---

## Documentation

### README Updates
- Keep clear and concise
- Add examples for new features
- Update table of contents
- Link to detailed docs

### Code Comments
```javascript
// Explain WHY, not WHAT
// Good:
// DCA waits 6 hours between buys to average out price volatility
if (timeSinceLastBuy >= 6 * 3600 * 1000) { ... }

// Bad: Just describes what code does
// Check if 6 hours have passed
if (timeSinceLastBuy >= 6 * 3600 * 1000) { ... }
```

### Commit Messages
```
feat: Add RSI divergence detection

- Detect bullish divergence when price makes lower low but RSI makes higher high
- Add configuration for divergence strength threshold
- Update ARCHITECTURE.md with new indicator
```

---

## Pull Request Checklist

Before submitting:
- [ ] Code runs without errors
- [ ] All tests pass (`npm test`)
- [ ] No console.log() statements (use logger)
- [ ] Comments explain complex logic
- [ ] Commit messages are descriptive
- [ ] README updated (if applicable)
- [ ] No secrets committed (.env, API keys)
- [ ] `.gitignore` excludes sensitive files

---

## Review Process

1. **Automated Checks** (CI/CD)
   - Linting
   - Unit tests
   - Security scan

2. **Maintainer Review**
   - Code quality
   - Logic correctness
   - Risk assessment
   - Documentation

3. **Feedback**
   - Changes requested
   - Or approved & merged

---

## Reporting Issues

### Bug Report Template
```markdown
**Describe the bug**
A clear description of what happens

**Steps to reproduce**
1. Set TRADING_MODE=paper
2. Run npm start
3. Wait for first trade
4. Expected: Trade fills correctly
5. Actual: [describe what happens]

**Logs**
```
[paste relevant logs from logs/error.log]
```

**Environment**
- OS: Windows 11
- Node.js: 18.0.0
- CHIMERA version: 1.0.0
```

### Feature Request Template
```markdown
**Is your feature related to a problem?**
Describe the problem

**Describe the solution you'd like**
Clear description of the feature

**Alternatives considered**
What else did you think about?

**Additional context**
Any other info
```

---

## Release Process

Maintainers only:

```bash
# 1. Update version in package.json
# 2. Update CHANGELOG.md
# 3. Commit and tag
git tag -a v1.1.0 -m "Release v1.1.0"
git push origin v1.1.0
# 4. GitHub automatically creates release
```

---

## Questions?

- 💬 Open a GitHub Discussion
- 🐛 Check existing Issues
- 📖 Read documentation first

---

## Recognition

All contributors will be:
- Listed in CONTRIBUTORS.md
- Thanked in release notes
- Given credit in commits

---

**Thank you for helping make CHIMERA better!** 🐉

---

*Last Updated: 2025-12-31*

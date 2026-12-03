SRC_DIR := src
OUT_DIR := out

SOURCES := $(wildcard $(SRC_DIR)/*.md)
OUTPUTS := $(patsubst $(SRC_DIR)/%.md,$(OUT_DIR)/%.html,$(SOURCES))

.PHONY: all check build deps lint test coverage package clean ci serve

all: build

check:
	@test -n "$(SOURCES)" || (echo "No Markdown sources found"; exit 1)

$(OUT_DIR):
	@mkdir -p $(OUT_DIR)

node_modules: package-lock.json
	@npm ci
	@touch node_modules

deps: node_modules

$(OUT_DIR)/%.html: $(SRC_DIR)/%.md package-lock.json | $(OUT_DIR) node_modules
	@echo "BUILD $< -> $@"
	@npm run --silent build -- $< $@

build: $(OUTPUTS)

lint: node_modules
	@npm run --silent lint

test: build
	@npm test --silent

package: test
	@npm pack

clean:
	@rm -rf $(OUT_DIR) coverage *.tgz
serve: build
	node tools/server.js

ci: clean deps check lint test package

coverage: build
	@mkdir -p coverage
	node --test --experimental-test-coverage \
	  --test-reporter=spec --test-reporter-destination=stdout \
	  --test-reporter=lcov --test-reporter-destination=coverage/lcov.info
serve: build
	@npm start

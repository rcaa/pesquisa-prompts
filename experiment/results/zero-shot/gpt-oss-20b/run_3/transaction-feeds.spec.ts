/// <reference types="cypress" />

import { format as formatDate } from "date-fns";

describe("Transaction Feeds", () => {
  const apiUrl = Cypress.env("apiUrl");
  const defaultPassword = Cypress.env("defaultPassword");
  const users = ["alice", "bob", "charlie"];

  before(() => {
    // Seed the database once for the whole suite
    cy.task("db:seed");
  });

  beforeEach(() => {
    // Login as the first user before each test
    cy.login(users[0], defaultPassword);
  });

  afterEach(() => {
    cy.logoutByXstate();
  });

  context("Navigation & Tabs", () => {
    it("should show the correct tab content when switching tabs", () => {
      cy.visit("/transactions");
      cy.getBySel("nav-transaction-tabs").should("be.visible");

      // Everyone tab (public)
      cy.getBySel("nav-public-tab").click();
      cy.url().should("include", "/transactions");
      cy.getBySel("transaction-item").should("have.length.greaterThan", 0);

      // Friends tab (contacts)
      cy.getBySel("nav-contacts-tab").click();
      cy.url().should("include", "/transactions/contacts");
      cy.getBySel("transaction-item").should("have.length.greaterThan", 0);

      // Mine tab (personal)
      cy.getBySel("nav-personal-tab").click();
      cy.url().should("include", "/transactions/personal");
      cy.getBySel("transaction-item").should("have.length.greaterThan", 0);
    });
  });

  context("Pagination", () => {
    it("should load next page of transactions", () => {
      cy.visit("/transactions/personal");
      cy.getBySel("transaction-item").should("have.length.greaterThan", 0);

      // Capture first page count
      cy.getBySel("transaction-item").then(($items) => {
        const firstPageCount = $items.length;

        // Trigger next page fetch via XState service
        cy.nextTransactionFeedPage("personalTransactionService", 2);

        // Wait for new items to appear
        cy.getBySel("transaction-item")
          .should("have.length.greaterThan", firstPageCount)
          .and("contain", "transaction-item");
      });
    });
  });

  context("Date Range Filter", () => {
    it("should filter transactions by a selected date range", () => {
      cy.visit("/transactions/personal");

      // Pick a date range that is guaranteed to exist in seeded data
      const start = new Date();
      start.setDate(start.getDate() - 7);
      const end = new Date();

      cy.pickDateRange(start, end);

      // After picking, the filter button should show the selected range
      const formattedStart = formatDate(start, "MMM, d yyyy");
      const formattedEnd = formatDate(end, "MMM, d yyyy");
      cy.getBySel("transaction-list-filter-date-range-button")
        .should("contain", `${formattedStart} - ${formattedEnd}`);

      // Verify that all displayed transactions fall within the range
      cy.getBySel("transaction-item").each(($el) => {
        cy.wrap($el)
          .find("[data-test='transaction-date']")
          .invoke("text")
          .then((dateText) => {
            const txDate = new Date(dateText);
            expect(txDate).to.be.within(start, end);
          });
      });
    });

    it("should clear the date range filter", () => {
      cy.visit("/transactions/personal");

      const start = new Date();
      start.setDate(start.getDate() - 3);
      const end = new Date();

      cy.pickDateRange(start, end);

      // Clear filter
      cy.getBySel("transaction-list-filter-date-clear-button").click();

      // Button should revert to "Date: ALL"
      cy.getBySel("transaction-list-filter-date-range-button")
        .should("contain", "Date: ALL");
    });
  });

  context("Amount Range Filter", () => {
    it("should filter transactions by amount range", () => {
      cy.visit("/transactions/personal");

      // Open amount range filter
      cy.getBySel("transaction-list-filter-amount-range-button").click();

      // Set range to 10 - 50
      cy.getBySel("transaction-list-filter-amount-range-slider")
        .invoke("val")
        .then((val) => {
          // Slider uses two values; we set them via the component's onChange
          cy.window().then((win) => {
            win
              .createTransactionService.send("SET_AMOUNT_RANGE", {
                amountMin: 10,
                amountMax: 50,
              })
              .then(() => {
                // Verify that displayed items are within range
                cy.getBySel("transaction-item").each(($el) => {
                  cy.wrap($el)
                    .find("[data-test='transaction-amount']")
                    .invoke("text")
                    .then((amountText) => {
                      const amount = parseFloat(amountText.replace(/[^0-9.-]+/g, ""));
                      expect(amount).to.be.within(10, 50);
                    });
                });
              });
          });
        });

      // Close the drawer/popover
      cy.getBySel("transaction-list-filter-amount-clear-button").click();
    });

    it("should clear the amount range filter", () => {
      cy.visit("/transactions/personal");

      cy.getBySel("transaction-list-filter-amount-range-button").click();
      cy.getBySel("transaction-list-filter-amount-clear-button").click();

      // Button should show default range
      cy.getBySel("transaction-list-filter-amount-range-button")
        .should("contain", "Amount: 0 - 100");
    });
  });

  context("Drawer Behavior on Mobile", () => {
    beforeEach(() => {
      cy.viewport(Cypress.env("mobileViewportWidthBreakpoint") - 10, 800);
    });

    it("should open and close the navigation drawer", () => {
      cy.visit("/transactions");
      cy.getBySel("sidenav-toggle").click();
      cy.getBySel("sidenav-username").should("contain", users[0]);

      cy.getBySel("sidenav-toggle").click();
      cy.getBySel("sidenav-username").should("not.exist");
    });

    it("should open date range filter drawer on mobile", () => {
      cy.visit("/transactions/personal");
      cy.getBySel("transaction-list-filter-date-range-button").click();
      cy.getBySel("date-range-filter-drawer").should("be.visible");
      cy.getBySel("date-range-filter-drawer-close").click();
      cy.getBySel("date-range-filter-drawer").should("not.exist");
    });

    it("should open amount range filter drawer on mobile", () => {
      cy.visit("/transactions/personal");
      cy.getBySel("transaction-list-filter-amount-range-button").click();
      cy.getBySel("amount-range-filter-drawer").should("be.visible");
      cy.getBySel("amount-range-filter-drawer-close").click();
      cy.getBySel("amount-range-filter-drawer").should("not.exist");
    });
  });

  context("Database Interaction", () => {
    it("should fetch transactions from the database via custom command", () => {
      cy.database("find", "transactions", { transactionType: "SEND" }).then(
        (tx) => {
          expect(tx).to.have.property("id");
          expect(tx).to.have.property("senderId");
        }
      );
    });
  });
});

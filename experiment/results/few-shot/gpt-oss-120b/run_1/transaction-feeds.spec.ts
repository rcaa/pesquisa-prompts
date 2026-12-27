/// <reference types="cypress" />

import { format as formatDate } from "date-fns";

describe("Transaction Feeds", () => {
  const username = "demo";
  const password = Cypress.env("defaultPassword");

  beforeEach(() => {
    // Reset & seed the DB, then log in
    cy.task("db:seed");
    cy.login(username, password);
    cy.visit("/");
    // Ensure the transaction nav tabs are loaded
    cy.getBySel("nav-transaction-tabs").should("be.visible");
  });

  it("navigates between public, contacts and personal feeds", () => {
    // Public (default) feed
    cy.location("pathname").should("eq", "/");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Contacts feed
    cy.getBySel("nav-contacts-tab").click();
    cy.location("pathname").should("eq", "/contacts");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Personal feed
    cy.getBySel("nav-personal-tab").click();
    cy.location("pathname").should("eq", "/personal");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
  });

  it("paginates the public transaction feed", () => {
    // Ensure we are on the public feed
    cy.getBySel("nav-public-tab").click();
    cy.location("pathname").should("eq", "/");

    // Capture initial number of items
    cy.getBySelLike("transaction-item")
      .its("length")
      .then((initialCount) => {
        // Request next page via the XState service used by the list component
        cy.nextTransactionFeedPage("transactionPublicListService", 2);
        // New items should be added
        cy.getBySelLike("transaction-item")
          .its("length")
          .should("be.gt", initialCount as number);
      });
  });

  it("filters transactions by date range", () => {
    // Open date range filter and pick a range (last 7 days)
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - 7);

    cy.pickDateRange(startDate, endDate);

    // The button label should now contain the formatted start/end dates
    const startLabel = formatDate(startDate, "MMM, d yyyy");
    const endLabel = formatDate(endDate, "MMM, d yyyy");
    const expectedLabel = `Date: ${startLabel} - ${endLabel}`;

    cy.getBySel("transaction-list-filter-date-range-button")
      .should("contain", startLabel)
      .and("contain", endLabel)
      .and("not.contain", "ALL");
  });

  it("filters transactions by amount range", () => {
    // Set amount range to 20 – 80 (the UI works with values 0‑100)
    cy.setTransactionAmountRange(20, 80);

    // The button label should reflect the chosen range
    cy.getBySel("transaction-list-filter-amount-range-button")
      .should("contain", "20")
      .and("contain", "80")
      .and("not.contain", "0 - 100");
  });

  it("clears date and amount filters", () => {
    // Apply both filters first
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - 5);
    cy.pickDateRange(startDate, endDate);
    cy.setTransactionAmountRange(10, 50);

    // Clear date filter
    cy.getBySel("transaction-list-filter-date-clear-button").click();
    cy.getBySel("transaction-list-filter-date-range-button")
      .should("contain", "ALL")
      .and("not.contain", formatDate(startDate, "MMM, d yyyy"));

    // Clear amount filter
    cy.getBySel("transaction-list-filter-amount-clear-button").click();
    cy.getBySel("transaction-list-filter-amount-range-button")
      .should("contain", "0 - 100")
      .and("not.contain", "10")
      .and("not.contain", "50");
  });

  it("shows the side navigation drawer on mobile and displays the logged‑in user", () => {
    // Switch to a mobile viewport
    cy.viewport(375, 667); // iPhone 6/7/8 dimensions

    // Open the sidenav
    cy.getBySel("sidenav-toggle").click();

    // Username should be visible in the drawer
    cy.getBySel("sidenav-username")
      .should("be.visible")
      .and("contain", username);

    // Close the drawer
    cy.getBySel("sidenav-toggle").click();
    cy.getBySel("sidenav-username").should("not.be.visible");
  });
});

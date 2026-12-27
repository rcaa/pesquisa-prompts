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
    // Logout after each test to clean state
    cy.logoutByXstate();
  });

  context("Navigation & Tabs", () => {
    it("should display the public feed by default", () => {
      cy.visit("/transactions");
      cy.getBySel("nav-transaction-tabs").should("be.visible");
      cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });

    it("should switch to contacts feed", () => {
      cy.getBySel("nav-contacts-tab").click();
      cy.getBySel("nav-contacts-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });

    it("should switch to personal feed", () => {
      cy.getBySel("nav-personal-tab").click();
      cy.getBySel("nav-personal-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });
  });

  context("Pagination", () => {
    it("should load next page of public feed", () => {
      cy.getBySel("nav-public-tab").click();
      cy.getBySel("transaction-list-filter-amount-range-button").should("be.visible");
      cy.getBySelLike("transaction-item").then((items) => {
        const firstPageCount = items.length;
        cy.nextTransactionFeedPage("publicFeedService", 2);
        cy.getBySelLike("transaction-item").should("have.length.greaterThan", firstPageCount);
      });
    });

    it("should load next page of contacts feed", () => {
      cy.getBySel("nav-contacts-tab").click();
      cy.nextTransactionFeedPage("contactsFeedService", 2);
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });
  });

  context("Date Range Filter", () => {
    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(startDate.getDate() + 7);

    it("should filter transactions by date range", () => {
      cy.getBySel("nav-public-tab").click();
      cy.pickDateRange(startDate, endDate);
      cy.getBySelLike("transaction-item").each((item) => {
        const dateText = item.find("[data-test='transaction-date']").text();
        const date = new Date(dateText);
        expect(date).to.be.within(startDate, endDate);
      });
    });

    it("should clear date range filter", () => {
      cy.getBySel("nav-public-tab").click();
      cy.pickDateRange(startDate, endDate);
      cy.getBySel("transaction-list-filter-date-clear-button").click();
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });
  });

  context("Amount Range Filter", () => {
    it("should filter transactions by amount range", () => {
      cy.getBySel("nav-public-tab").click();
      cy.setTransactionAmountRange(10, 50);
      cy.getBySelLike("transaction-item").each((item) => {
        const amountText = item.find("[data-test='transaction-amount']").text();
        const amount = parseFloat(amountText.replace(/[^0-9.-]+/g, ""));
        expect(amount).to.be.within(10, 50);
      });
    });

    it("should clear amount range filter", () => {
      cy.getBySel("nav-public-tab").click();
      cy.setTransactionAmountRange(10, 50);
      cy.getBySel("transaction-list-filter-amount-clear-button").click();
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });
  });

  context("Transaction Creation", () => {
    it("should create a new transaction and appear in personal feed", () => {
      const payload = {
        transactionType: "SEND",
        amount: 25,
        description: "Test transaction",
        sender: { id: users[0] },
        receiver: { id: users[1] },
      };
      cy.createTransaction(payload);
      cy.getBySel("nav-personal-tab").click();
      cy.getBySelLike("transaction-item")
        .first()
        .within(() => {
          cy.contains("Test transaction");
          cy.contains("25");
        });
    });
  });

  context("Drawer Behavior on Mobile", () => {
    beforeEach(() => {
      cy.viewport(Cypress.env("mobileViewportWidthBreakpoint") - 10, 800);
    });

    it("should open and close the navigation drawer", () => {
      cy.getBySel("sidenav-toggle").click();
      cy.getBySel("sidenav-username").should("contain", users[0]);
      cy.getBySel("sidenav-toggle").click();
      cy.getBySel("sidenav-username").should("not.be.visible");
    });

    it("should open date range picker in drawer mode", () => {
      cy.getBySel("nav-public-tab").click();
      cy.getBySel("transaction-list-filter-date-range-button").click();
      cy.getBySel("date-range-filter-drawer").should("be.visible");
      cy.getBySel("date-range-filter-drawer-close").click();
      cy.getBySel("date-range-filter-drawer").should("not.be.visible");
    });

    it("should open amount range picker in drawer mode", () => {
      cy.getBySel("nav-public-tab").click();
      cy.getBySel("transaction-list-filter-amount-range-button").click();
      cy.getBySel("amount-range-filter-drawer").should("be.visible");
      cy.getBySel("amount-range-filter-drawer-close").click();
      cy.getBySel("amount-range-filter-drawer").should("not.be.visible");
    });
  });
});

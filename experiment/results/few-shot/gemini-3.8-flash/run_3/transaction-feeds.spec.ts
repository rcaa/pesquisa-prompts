/// <reference types="cypress" />

import { isMobile } from "../../support/utils";
import { User } from "../../../src/models";

describe("Transaction Feed", () => {
  const ctx: { user?: User } = {};

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/transactions*").as("personalTransactions");
    cy.route("GET", "/transactions/public*").as("publicTransactions");
    cy.route("GET", "/transactions/contacts*").as("contactsTransactions");

    cy.database("find", "users").then((user: any) => {
      ctx.user = user;
      cy.loginByXstate(ctx.user!.username);
    });
  });

  describe("app layout and responsiveness", () => {
    it("toggles cache navigation drawer", () => {
      if (isMobile()) {
        cy.getBySel("sidenav-toggle").click();
        cy.getBySel("sidenav-drawer").should("be.visible");
        cy.get(".MuiBackdrop-root").click({ force: true });
        cy.getBySel("sidenav-drawer").should("not.be.visible");
      } else {
        cy.getBySel("sidenav-toggle").click();
        cy.getBySel("sidenav-drawer").should("not.be.visible");
      }
    });
  });

  describe("renders and paginates transaction feeds", () => {
    it("renders transactions list for public, contacts and personal feeds", () => {
      cy.wait("@publicTransactions");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 1);

      cy.getBySel("nav-contacts-tab").click();
      cy.wait("@contactsTransactions");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 1);

      cy.getBySel("nav-personal-tab").click();
      cy.wait("@personalTransactions");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 1);

      cy.getBySel("nav-public-tab").click();
      cy.wait("@publicTransactions");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 1);
    });

    it("renders and paginates transactions feeds", () => {
      cy.wait("@publicTransactions");
      cy.nextTransactionFeedPage("publicTransactionsService", 2);
      cy.wait("@publicTransactions");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 10);

      cy.getBySel("nav-contacts-tab").click();
      cy.wait("@contactsTransactions");
      cy.nextTransactionFeedPage("contactsTransactionsService", 2);
      cy.wait("@contactsTransactions");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 10);

      cy.getBySel("nav-personal-tab").click();
      cy.wait("@personalTransactions");
      cy.nextTransactionFeedPage("personalTransactionsService", 2);
      cy.wait("@personalTransactions");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 10);
    });
  });

  describe("filters transactions feeds by date range", () => {
    it("filters transactions feeds by date range", () => {
      cy.wait("@publicTransactions");
      cy.pickDateRange(new Date(2014, 0, 1), new Date(2014, 0, 1));
      cy.wait("@publicTransactions");
      cy.getBySelLike("transaction-item").should("have.length", 0);
      cy.getBySel("transaction-list-filter-date-clear-button").click();
      cy.wait("@publicTransactions");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });

    it("does not show date clear button if no date range is selected", () => {
      cy.getBySel("transaction-list-filter-date-clear-button").should("not.exist");
    });
  });

  describe("filters transactions feeds by amount range", () => {
    it("filters transactions feeds by amount range", () => {
      cy.wait("@publicTransactions");
      cy.setTransactionAmountRange(150, 600);
      cy.wait("@publicTransactions");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
      cy.getBySel("transaction-list-filter-amount-clear-button").click();
      cy.wait("@publicTransactions");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });

    it("does not show amount clear button if no amount range is selected", () => {
      cy.getBySel("transaction-list-filter-amount-clear-button").should("not.exist");
    });
  });

  describe("filters transactions feeds by date range and amount range", () => {
    it("filters transactions feeds by date range and amount range", () => {
      cy.wait("@publicTransactions");
      cy.pickDateRange(new Date(2014, 0, 1), new Date(2014, 0, 1));
      cy.wait("@publicTransactions");
      cy.getBySelLike("transaction-item").should("have.length", 0);

      cy.setTransactionAmountRange(150, 600);
      cy.wait("@publicTransactions");
      cy.getBySelLike("transaction-item").should("have.length", 0);

      cy.getBySel("transaction-list-filter-date-clear-button").click();
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-amount-clear-button").click();
      cy.wait("@publicTransactions");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });
  });
});

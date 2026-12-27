/// <reference types="cypress" />

// cypress/tests/ui/transaction-view.spec.ts
import { TransactionRequestStatus } from "../../src/models";

describe("Transaction View", () => {
  const apiUrl = Cypress.env("apiUrl");
  const defaultPassword = Cypress.env("defaultPassword");

  before(() => {
    // Seed the database once for the whole suite
    cy.task("db:seed");
  });

  beforeEach(() => {
    // Ensure a clean state before each test
    cy.task("db:seed");
    cy.login("alice", defaultPassword);
  });

  it("should display a list of transactions and navigate to detail view", () => {
    // Create a transaction between Alice and Bob
    cy.createTransaction({
      transactionType: "PAYMENT",
      amount: 5000,
      description: "Test payment",
      sender: { id: "alice" },
      receiver: { id: "bob" },
    });

    // Visit the transaction list page
    cy.visit("/transactions");
    cy.getBySel("transaction-item").should("have.length.greaterThan", 0);

    // Click the first transaction to view details
    cy.getBySelLike("transaction-item").first().click();

    // Verify that the detail view is rendered
    cy.getBySel("transaction-detail-header").should("contain", "Transaction Detail");
    cy.getBySel(`transaction-item-${Cypress.$('[data-test^="transaction-item-"]').first().attr("data-test")}`).should(
      "be.visible"
    );
  });

  it("should allow liking a transaction", () => {
    // Create a transaction
    cy.createTransaction({
      transactionType: "PAYMENT",
      amount: 2000,
      description: "Like test",
      sender: { id: "alice" },
      receiver: { id: "bob" },
    });

    // Open the transaction detail
    cy.visit("/transactions");
    cy.getBySelLike("transaction-item").first().click();

    // Capture initial like count
    cy.getBySel(`transaction-like-count-${Cypress.$('[data-test^="transaction-item-"]').first().attr("data-test")}`).then(
      ($el) => {
        const initialCount = parseInt($el.text(), 10);

        // Click the like button
        cy.getBySel(`transaction-like-button-${Cypress.$('[data-test^="transaction-item-"]').first().attr("data-test")}`).click();

        // Verify like count incremented
        cy.getBySel(`transaction-like-count-${Cypress.$('[data-test^="transaction-item-"]').first().attr("data-test")}`).should(
          "contain",
          initialCount + 1
        );
      }
    );
  });

  it("should allow adding a comment to a transaction", () => {
    // Create a transaction
    cy.createTransaction({
      transactionType: "PAYMENT",
      amount: 3000,
      description: "Comment test",
      sender: { id: "alice" },
      receiver: { id: "bob" },
    });

    // Open the transaction detail
    cy.visit("/transactions");
    cy.getBySelLike("transaction-item").first().click();

    // Add a comment
    const commentText = "This is a test comment";
    cy.getBySel(`transaction-comment-input-${Cypress.$('[data-test^="transaction-item-"]').first().attr("data-test")}`)
      .type(commentText)
      .should("have.value", commentText);
    cy.getBySel(`transaction-comment-input-${Cypress.$('[data-test^="transaction-item-"]').first().attr("data-test")}`)
      .closest("form")
      .submit();

    // Verify comment appears in the list
    cy.getBySelLike("comment-list-item").should("contain", commentText);
  });

  it("should allow the receiver to accept a payment request", () => {
    // Alice creates a payment request to Bob
    cy.createTransaction({
      transactionType: "REQUEST",
      amount: 1500,
      description: "Request for lunch",
      sender: { id: "alice" },
      receiver: { id: "bob" },
    });

    // Log in as Bob
    cy.logoutByXstate();
    cy.loginByXstate("bob", defaultPassword);

    // Open the transaction detail
    cy.visit("/transactions");
    cy.getBySelLike("transaction-item").first().click();

    // Accept the request
    cy.getBySel(`transaction-accept-request-${Cypress.$('[data-test^="transaction-item-"]').first().attr("data-test")}`).click();

    // Verify the request status updated to accepted
    cy.getBySel(`transaction-item-${Cypress.$('[data-test^="transaction-item-"]').first().attr("data-test")}`)
      .should("contain", TransactionRequestStatus.accepted);
  });

  it("should allow the receiver to reject a payment request", () => {
    // Alice creates a payment request to Bob
    cy.createTransaction({
      transactionType: "REQUEST",
      amount: 2000,
      description: "Request for coffee",
      sender: { id: "alice" },
      receiver: { id: "bob" },
    });

    // Log in as Bob
    cy.logoutByXstate();
    cy.loginByXstate("bob", defaultPassword);

    // Open the transaction detail
    cy.visit("/transactions");
    cy.getBySelLike("transaction-item").first().click();

    // Reject the request
    cy.getBySel(`transaction-reject-request-${Cypress.$('[data-test^="transaction-item-"]').first().attr("data-test")}`).click();

    // Verify the request status updated to rejected
    cy.getBySel(`transaction-item-${Cypress.$('[data-test^="transaction-item-"]').first().attr("data-test")}`)
      .should("contain", TransactionRequestStatus.rejected);
  });
});

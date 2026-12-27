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

    // Verify that the transaction appears in the list
    cy.getBySelLike("transaction-item").should("have.length.at.least", 1);
    cy.getBySelLike("transaction-item")
      .first()
      .within(() => {
        cy.getBySel("transaction-amount").should("contain.text", "$50.00");
      });

    // Click on the first transaction to view details
    cy.getBySelLike("transaction-item")
      .first()
      .click();

    // Verify that the detail view is rendered
    cy.getBySel("transaction-detail-header").should(
      "contain.text",
      "Transaction Detail"
    );
    cy.getBySel(`transaction-item-${Cypress.$("[data-test^='transaction-item-']").first().attr("data-test")}`)
      .should("be.visible");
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

    // Visit detail view
    cy.visit("/transactions");
    cy.getBySelLike("transaction-item")
      .first()
      .click();

    // Capture the transaction id from the URL
    cy.url().then((url) => {
      const transactionId = url.split("/").pop();

      // Ensure like count starts at 0
      cy.getBySel(`transaction-like-count-${transactionId}`).should(
        "contain.text",
        "0"
      );

      // Click like button
      cy.getBySel(`transaction-like-button-${transactionId}`).click();

      // Like count should increment
      cy.getBySel(`transaction-like-count-${transactionId}`).should(
        "contain.text",
        "1"
      );

      // Like button should be disabled after liking
      cy.getBySel(`transaction-like-button-${transactionId}`).should(
        "be.disabled"
      );
    });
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

    // Visit detail view
    cy.visit("/transactions");
    cy.getBySelLike("transaction-item")
      .first()
      .click();

    // Capture the transaction id from the URL
    cy.url().then((url) => {
      const transactionId = url.split("/").pop();

      // Ensure no comments initially
      cy.getBySel(`comment-list-item-${transactionId}`).should("not.exist");

      // Type a comment
      cy.getBySel(`transaction-comment-input-${transactionId}`)
        .type("This is a test comment")
        .should("have.value", "This is a test comment");

      // Submit the form
      cy.getBySel(`transaction-comment-input-${transactionId}`)
        .parents("form")
        .submit();

      // Comment should appear in the list
      cy.getBySel(`comment-list-item-${transactionId}`).should(
        "contain.text",
        "This is a test comment"
      );
    });
  });

  it("should allow the receiver to accept or reject a payment request", () => {
    // Create a payment request from Alice to Bob
    cy.createTransaction({
      transactionType: "REQUEST",
      amount: 1500,
      description: "Request test",
      sender: { id: "alice" },
      receiver: { id: "bob" },
    });

    // Log in as Bob
    cy.logoutByXstate();
    cy.loginByXstate("bob", defaultPassword);

    // Visit detail view
    cy.visit("/transactions");
    cy.getBySelLike("transaction-item")
      .first()
      .click();

    // Capture the transaction id from the URL
    cy.url().then((url) => {
      const transactionId = url.split("/").pop();

      // Verify that accept/reject buttons are visible
      cy.getBySel(`transaction-accept-request-${transactionId}`).should(
        "be.visible"
      );
      cy.getBySel(`transaction-reject-request-${transactionId}`).should(
        "be.visible"
      );

      // Reject the request
      cy.getBySel(`transaction-reject-request-${transactionId}`).click();

      // After rejection, the buttons should disappear
      cy.getBySel(`transaction-accept-request-${transactionId}`).should(
        "not.exist"
      );
      cy.getBySel(`transaction-reject-request-${transactionId}`).should(
        "not.exist"
      );

      // Re-open the transaction to verify status
      cy.visit(`/transactions/${transactionId}`);
      cy.getBySel(`transaction-accept-request-${transactionId}`).should(
        "not.exist"
      );
    });
  });

  it("should prevent liking a transaction twice", () => {
    // Create a transaction
    cy.createTransaction({
      transactionType: "PAYMENT",
      amount: 4000,
      description: "Double like test",
      sender: { id: "alice" },
      receiver: { id: "bob" },
    });

    // Visit detail view
    cy.visit("/transactions");
    cy.getBySelLike("transaction-item")
      .first()
      .click();

    // Capture the transaction id from the URL
    cy.url().then((url) => {
      const transactionId = url.split("/").pop();

      // Like once
      cy.getBySel(`transaction-like-button-${transactionId}`).click();

      // Attempt to like again
      cy.getBySel(`transaction-like-button-${transactionId}`).click();

      // Like count should still be 1
      cy.getBySel(`transaction-like-count-${transactionId}`).should(
        "contain.text",
        "1"
      );
    });
  });
});

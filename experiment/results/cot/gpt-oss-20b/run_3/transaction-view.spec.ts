/// <reference types="cypress" />

// cypress/tests/ui/transaction-view.spec.ts
// Cypress Real World App – Transaction View acceptance tests
// -----------------------------------------------------------
// These tests exercise the core user flows around transaction details:
//   • Viewing a transaction
//   • Liking a transaction
//   • Commenting on a transaction
//   • Accepting / rejecting a payment request
//
// The tests rely on the custom commands defined in
//   cypress/support/commands.ts
// and on the backend test‑data API exposed at
//   http://localhost:3001/testData
//
// All selectors are data‑test attributes that are stable across
//   UI changes.  The tests are written in TypeScript and are
//   fully executable with Cypress 5.4.0.

const USER_A = "alice";
const USER_B = "bob";
const DEFAULT_PASSWORD = Cypress.env("defaultPassword");

describe("Transaction View – End‑to‑end", () => {
  // ------------------------------------------------------------------
  // 1️⃣  Test data preparation
  // ------------------------------------------------------------------
  before(() => {
    // Seed the database once for the whole suite
    cy.task("db:seed");
  });

  // ------------------------------------------------------------------
  // 2️⃣  Helper – create a transaction via the UI service
  // ------------------------------------------------------------------
  const createTransaction = (payload: any) => {
    // The custom command `createTransaction` uses the XState
    // service exposed on the window.  It returns a Cypress chain.
    cy.createTransaction(payload);
  };

  // ------------------------------------------------------------------
  // 3️⃣  Test suite – each test starts with a fresh login
  // ------------------------------------------------------------------
  beforeEach(() => {
    // Login as USER_A before every test
    cy.login(USER_A, DEFAULT_PASSWORD);
  });

  // ------------------------------------------------------------------
  // 4️⃣  Test – View a transaction detail
  // ------------------------------------------------------------------
  it("should display the transaction details correctly", () => {
    // Create a normal transfer transaction
    const payload = {
      transactionType: "TRANSFER",
      amount: 5000, // in cents
      description: "Lunch payment",
      sender: { id: USER_A },
      receiver: { id: USER_B },
    };
    createTransaction(payload);

    // The transaction list shows the new item – grab its id
    cy.getBySelLike("transaction-item")
      .first()
      .invoke("attr", "data-test")
      .then((attr) => {
        const idMatch = attr?.match(/transaction-item-(\w+)/);
        const transactionId = idMatch?.[1];
        expect(transactionId).to.exist;

        // Visit the detail page
        cy.visit(`/transactions/${transactionId}`);

        // Verify header
        cy.getBySel("transaction-detail-header")
          .should("be.visible")
          .and("contain.text", "Transaction Detail");

        // Verify description
        cy.contains("Lunch payment").should("be.visible");

        // Verify amount (formatted by TransactionAmount component)
        cy.getBySel(`transaction-item-${transactionId}`)
          .find("[data-test='transaction-amount']")
          .should("be.visible");

        // Verify like count starts at 0
        cy.getBySel(`transaction-like-count-${transactionId}`)
          .should("contain.text", "0");
      });
  });

  // ------------------------------------------------------------------
  // 5️⃣  Test – Liking a transaction
  // ------------------------------------------------------------------
  it("should allow the current user to like a transaction", () => {
    const payload = {
      transactionType: "TRANSFER",
      amount: 2000,
      description: "Coffee",
      sender: { id: USER_A },
      receiver: { id: USER_B },
    };
    createTransaction(payload);

    cy.getBySelLike("transaction-item")
      .first()
      .invoke("attr", "data-test")
      .then((attr) => {
        const idMatch = attr?.match(/transaction-item-(\w+)/);
        const transactionId = idMatch?.[1];
        expect(transactionId).to.exist;

        cy.visit(`/transactions/${transactionId}`);

        // Like button should be enabled initially
        cy.getBySel(`transaction-like-button-${transactionId}`)
          .should("be.enabled")
          .click();

        // After clicking, the like count increments and button disables
        cy.getBySel(`transaction-like-count-${transactionId}`)
          .should("contain.text", "1");
        cy.getBySel(`transaction-like-button-${transactionId}`)
          .should("be.disabled");
      });
  });

  // ------------------------------------------------------------------
  // 6️⃣  Test – Commenting on a transaction
  // ------------------------------------------------------------------
  it("should allow the current user to add a comment", () => {
    const payload = {
      transactionType: "TRANSFER",
      amount: 3000,
      description: "Book purchase",
      sender: { id: USER_A },
      receiver: { id: USER_B },
    };
    createTransaction(payload);

    cy.getBySelLike("transaction-item")
      .first()
      .invoke("attr", "data-test")
      .then((attr) => {
        const idMatch = attr?.match(/transaction-item-(\w+)/);
        const transactionId = idMatch?.[1];
        expect(transactionId).to.exist;

        cy.visit(`/transactions/${transactionId}`);

        const commentText = "Nice transaction!";

        // Type comment and submit
        cy.getBySel(`transaction-comment-input-${transactionId}`)
          .type(commentText)
          .should("have.value", commentText);

        cy.getBySel(`transaction-comment-input-${transactionId}`)
          .closest("form")
          .submit();

        // The comment should appear in the list
        cy.getBySelLike(`comment-list-item-`)
          .should("contain.text", commentText);
      });
  });

  // ------------------------------------------------------------------
  // 7️⃣  Test – Accepting a payment request
  // ------------------------------------------------------------------
  it("should allow the receiver to accept a payment request", () => {
    // Create a request transaction where USER_B is the receiver
    const payload = {
      transactionType: "REQUEST",
      amount: 1500,
      description: "Dinner request",
      sender: { id: USER_A },
      receiver: { id: USER_B },
    };
    createTransaction(payload);

    cy.getBySelLike("transaction-item")
      .first()
      .invoke("attr", "data-test")
      .then((attr) => {
        const idMatch = attr?.match(/transaction-item-(\w+)/);
        const transactionId = idMatch?.[1];
        expect(transactionId).to.exist;

        // Switch to USER_B to act as the receiver
        cy.switchUser(USER_B);

        cy.visit(`/transactions/${transactionId}`);

        // Accept button should be visible
        cy.getBySel(`transaction-accept-request-${transactionId}`)
          .should("be.visible")
          .click();

        // After accepting, the accept/reject buttons disappear
        cy.getBySel(`transaction-accept-request-${transactionId}`).should(
          "not.exist"
        );
        cy.getBySel(`transaction-reject-request-${transactionId}`).should(
          "not.exist"
        );

        // The transaction status should now be "accepted" – the UI
        // does not display the status directly, but the request
        // buttons are gone, which is sufficient for this test.
      });
  });

  // ------------------------------------------------------------------
  // 8️⃣  Test – Rejecting a payment request
  // ------------------------------------------------------------------
  it("should allow the receiver to reject a payment request", () => {
    const payload = {
      transactionType: "REQUEST",
      amount: 2000,
      description: "Gift request",
      sender: { id: USER_A },
      receiver: { id: USER_B },
    };
    createTransaction(payload);

    cy.getBySelLike("transaction-item")
      .first()
      .invoke("attr", "data-test")
      .then((attr) => {
        const idMatch = attr?.match(/transaction-item-(\w+)/);
        const transactionId = idMatch?.[1];
        expect(transactionId).to.exist;

        cy.switchUser(USER_B);

        cy.visit(`/transactions/${transactionId}`);

        // Reject button should be visible
        cy.getBySel(`transaction-reject-request-${transactionId}`)
          .should("be.visible")
          .click();

        // After rejecting, the accept/reject buttons disappear
        cy.getBySel(`transaction-accept-request-${transactionId}`).should(
          "not.exist"
        );
        cy.getBySel(`transaction-reject-request-${transactionId}`).should(
          "not.exist"
        );
      });
  });
});

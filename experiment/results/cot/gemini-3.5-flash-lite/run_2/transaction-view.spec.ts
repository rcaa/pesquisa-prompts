import { User, Transaction } from "../../../src/models";

describe("Transaction View", () => {
  let user: User;
  let transaction: Transaction;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users", { username: "heath93" }).then((u: User) => {
      user = u;
    });
  });

  it("allows a user to view transaction details and like a transaction", () => {
    cy.database("find", "transactions", { senderId: user.id }).then((tx: Transaction) => {
      transaction = tx;
      cy.loginByXstate(user.username);
      cy.visit(`/transaction/${transaction.id}`);

      cy.getBySel("transaction-detail-header").should("be.visible");
      cy.getBySel(`transaction-item-${transaction.id}`).should("be.visible");

      cy.getBySel(`transaction-like-count-${transaction.id}`).then(($count) => {
        const initialCount = parseInt($count.text().trim(), 10);

        cy.getBySel(`transaction-like-button-${transaction.id}`).click();

        cy.getBySel(`transaction-like-count-${transaction.id}`).should(
          "contain",
          initialCount + 1
        );
        cy.getBySel(`transaction-like-button-${transaction.id}`).should("be.disabled");
      });
    });
  });

  it("allows a user to comment on a transaction", () => {
    cy.database("find", "transactions", { senderId: user.id }).then((tx: Transaction) => {
      transaction = tx;
      cy.loginByXstate(user.username);
      cy.visit(`/transaction/${transaction.id}`);

      const commentContent = "This is a wonderful cypress test comment!";
      cy.getBySel(`transaction-comment-input-${transaction.id}`)
        .type(`${commentContent}{enter}`);

      cy.getBySelLike("comment-list-item")
        .should("contain", commentContent);
    });
  });

  it("allows the receiver of a payment request to accept the request", () => {
    cy.database("find", "transactions", {
      transactionType: "request",
      requestStatus: "pending",
    }).then((tx: Transaction) => {
      transaction = tx;
      cy.database("find", "users", { id: transaction.receiverId }).then((receiver: User) => {
        cy.loginByXstate(receiver.username);
        cy.visit(`/transaction/${transaction.id}`);

        cy.getBySel(`transaction-accept-request-${transaction.id}`)
          .should("be.visible")
          .click();

        cy.getBySel(`transaction-accept-request-${transaction.id}`).should("not.be.visible");
      });
    });
  });

  it("allows the receiver of a payment request to reject the request", () => {
    cy.database("find", "transactions", {
      transactionType: "request",
      requestStatus: "pending",
    }).then((tx: Transaction) => {
      transaction = tx;
      cy.database("find", "users", { id: transaction.receiverId }).then((receiver: User) => {
        cy.loginByXstate(receiver.username);
        cy.visit(`/transaction/${transaction.id}`);

        cy.getBySel(`transaction-reject-request-${transaction.id}`)
          .should("be.visible")
          .click();

        cy.getBySel(`transaction-reject-request-${transaction.id}`).should("not.be.visible");
      });
    });
  });
});

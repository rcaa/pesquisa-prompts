import { User } from "../../../src/models";

describe("New Transaction", () => {
  let user: User;
  let contact: User;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users", { username: "beverly_clark" }).then((u: User) => {
      user = u;
    });
    cy.database("find", "users", { username: "heath_block" }).then((c: User) => {
      contact = c;
    });
    cy.loginByXstate("beverly_clark");
    cy.visit("/transaction/new");
  });

  it("submits a transaction payment and displays the confirmation", () => {
    cy.getBySel("user-list-search-input").type(contact.firstName, { delay: 100 });
    cy.getBySel(`user-list-item-${contact.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("35");
    cy.getBySel("transaction-create-description-input").type("Dinner and drinks");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
    cy.contains("Paid $35.00 for Dinner and drinks").should("be.visible");

    cy.getBySel("new-transaction-return-to-transactions").click();
    cy.url().should("eq", `${Cypress.config().baseUrl}/`);
    cy.getBySelLike("transaction-item").should("contain", "Dinner and drinks");
  });

  it("submits a transaction request and displays the confirmation", () => {
    cy.getBySel("user-list-search-input").type(contact.firstName, { delay: 100 });
    cy.getBySel(`user-list-item-${contact.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("150");
    cy.getBySel("transaction-create-description-input").type("Concert tickets");
    cy.getBySel("transaction-create-submit-request").click();

    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
    cy.contains("Requested $150.00 for Concert tickets").should("be.visible");

    cy.getBySel("new-transaction-create-another-transaction").click();
    cy.url().should("include", "/transaction/new");
    cy.getBySel("user-list-search-input").should("be.visible");
  });

  it("validates required fields on the transaction form", () => {
    cy.getBySel("user-list-search-input").type(contact.firstName, { delay: 100 });
    cy.getBySel(`user-list-item-${contact.id}`).click();

    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    cy.getBySel("transaction-create-amount-input").type("50");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");

    cy.getBySel("transaction-create-amount-input").clear();
    cy.getBySel("transaction-create-description-input").type("Cab fare");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
  });

  it("searches and filters contacts correctly", () => {
    cy.getBySel("user-list-search-input").type("Heath", { delay: 100 });
    cy.getBySel(`user-list-item-${contact.id}`).should("be.visible");

    cy.getBySel("user-list-search-input").clear().type("NonExistentUserXYZ", { delay: 100 });
    cy.getBySelLike("user-list-item").should("not.exist");
  });
});
